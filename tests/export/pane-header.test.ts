import { describe, expect, test, beforeEach, afterEach } from "bun:test"
import { buildSnapshot, exportPaneHeader } from "../../src/export/pane-header.ts"
import type { SessionData } from "../../src/core/model.ts"
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "fs"
import { join } from "path"
import { tmpdir } from "os"

const TMP_DIR = join(tmpdir(), "claude-statusline-pane-header-tests")

const data: SessionData = {
  agent: "claude", model: "Opus 5.5 1M", effortLevel: null, state: null,
  contextPercent: 37.4, contextTokens: 1000, contextWindowSize: null, compactWindowSize: null,
  cost: 21.09, costEstimated: null, durationMs: null, linesAdded: null, linesRemoved: null,
  cwd: "", sessionId: null, sessionName: "kitty bar", rateLimits: [],
  vimMode: null, worktree: null, outputStyle: null,
}

beforeEach(() => {
  rmSync(TMP_DIR, { recursive: true, force: true })
})

afterEach(() => {
  rmSync(TMP_DIR, { recursive: true, force: true })
})

describe("buildSnapshot", () => {
  test("maps the session data into the pane-header schema", () => {
    expect(buildSnapshot(data, "high", 1234)).toEqual({
      agent: "claude",
      model: "Opus 5.5 1M",
      effort: "high",
      context_pct: 37,
      context_tokens: 1000,
      cost_usd: 21.09,
      session_name: "kitty bar",
      updated_at: 1234,
    })
  })

  test("keeps effort null when unset", () => {
    expect(buildSnapshot(data, null, 0).effort).toBeNull()
  })
})

describe("exportPaneHeader", () => {
  test("does nothing without PANE_HEADER_DIR", () => {
    exportPaneHeader({ KITTY_WINDOW_ID: "7" }, data, null)
    expect(existsSync(TMP_DIR)).toBe(false)
  })

  test("does nothing outside kitty and herdr (no window or pane id)", () => {
    exportPaneHeader({ PANE_HEADER_DIR: TMP_DIR }, data, null)
    expect(existsSync(TMP_DIR)).toBe(false)
  })

  test("writes <window id>.json with the snapshot", () => {
    exportPaneHeader({ PANE_HEADER_DIR: TMP_DIR, KITTY_WINDOW_ID: "7" }, data, "max")
    const snap = JSON.parse(readFileSync(join(TMP_DIR, "7.json"), "utf8"))
    expect(snap.model).toBe("Opus 5.5 1M")
    expect(snap.effort).toBe("max")
  })

  test("leaves no temp files behind", () => {
    exportPaneHeader({ PANE_HEADER_DIR: TMP_DIR, KITTY_WINDOW_ID: "7" }, data, null)
    expect(readdirSync(TMP_DIR)).toEqual(["7.json"])
  })

  test("keeps the directory and file private to the user", () => {
    exportPaneHeader({ PANE_HEADER_DIR: TMP_DIR, KITTY_WINDOW_ID: "7" }, data, null)
    expect(statSync(TMP_DIR).mode & 0o777).toBe(0o700)
    expect(statSync(join(TMP_DIR, "7.json")).mode & 0o777).toBe(0o600)
  })

  test("writes herdr-<pane id>.json inside a herdr pane", () => {
    exportPaneHeader({ PANE_HEADER_DIR: TMP_DIR, HERDR_PANE_ID: "w15:p1" }, data, "high")
    expect(readdirSync(TMP_DIR)).toEqual(["herdr-w15_p1.json"])
    const snap = JSON.parse(readFileSync(join(TMP_DIR, "herdr-w15_p1.json"), "utf8"))
    expect(snap.effort).toBe("high")
  })

  test("writes both files when both ids are present", () => {
    exportPaneHeader({ PANE_HEADER_DIR: TMP_DIR, KITTY_WINDOW_ID: "7", HERDR_PANE_ID: "w1:p2" }, data, null)
    expect(readdirSync(TMP_DIR).sort()).toEqual(["7.json", "herdr-w1_p2.json"])
  })

  test("ignores a herdr pane id with path characters", () => {
    mkdirSync(TMP_DIR, { recursive: true })
    exportPaneHeader({ PANE_HEADER_DIR: TMP_DIR, HERDR_PANE_ID: "../w1" }, data, null)
    expect(readdirSync(TMP_DIR)).toEqual([])
  })

  test("writes hc-<terminal>.json inside a herdr-core terminal", () => {
    exportPaneHeader({ PANE_HEADER_DIR: TMP_DIR, HC_TERMINAL_ID: "t7" }, data, "high")
    expect(readdirSync(TMP_DIR)).toEqual(["hc-t7.json"])
    const snap = JSON.parse(readFileSync(join(TMP_DIR, "hc-t7.json"), "utf8"))
    expect(snap.model).toBe(data.model)
  })

  test("ignores a herdr-core terminal id with path characters (remote vps/t7)", () => {
    mkdirSync(TMP_DIR, { recursive: true })
    exportPaneHeader({ PANE_HEADER_DIR: TMP_DIR, HC_TERMINAL_ID: "vps/t7" }, data, null)
    expect(readdirSync(TMP_DIR)).toEqual([])
  })

  test("ignores a window id that is not a number", () => {
    mkdirSync(TMP_DIR, { recursive: true })
    exportPaneHeader({ PANE_HEADER_DIR: TMP_DIR, KITTY_WINDOW_ID: "../evil" }, data, null)
    expect(readdirSync(TMP_DIR)).toEqual([])
  })
})
