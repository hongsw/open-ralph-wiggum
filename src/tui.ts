/**
 * Ralph TUI - Terminal User Interface for Ralph Wiggum Loop
 * Built with OpenTUI
 */

import { createCliRenderer, Box, Text, type Component } from "@opentui/core";

export interface RalphTUIState {
  iteration: number;
  maxIterations: number;
  minIterations: number;
  elapsedMs: number;
  status: "idle" | "running" | "completed" | "stopped";
  agent: string;
  model: string;
  prompt: string;
  completionPromise: string;
  tasksMode: boolean;
  taskPromise: string;
  toolCounts: Map<string, number>;
  outputLines: string[];
  errors: string[];
  filesModified: string[];
}

export interface RalphTUIConfig {
  onStop?: () => void;
  onAddContext?: (context: string) => void;
}

const COLORS = {
  primary: "#00BFFF",    // Deep sky blue
  success: "#00FF00",    // Green
  warning: "#FFFF00",    // Yellow
  error: "#FF4444",      // Red
  muted: "#888888",      // Gray
  white: "#FFFFFF",
  cyan: "#00FFFF",
  magenta: "#FF00FF",
};

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function formatToolSummary(toolCounts: Map<string, number>, maxItems = 5): string {
  if (!toolCounts.size) return "none";
  const entries = Array.from(toolCounts.entries()).sort((a, b) => b[1] - a[1]);
  const shown = entries.slice(0, maxItems);
  const remaining = entries.length - shown.length;
  const parts = shown.map(([name, count]) => `${name}:${count}`);
  if (remaining > 0) {
    parts.push(`+${remaining}`);
  }
  return parts.join(" ");
}

function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.substring(0, maxLen - 3) + "...";
}

export class RalphTUI {
  private renderer: Awaited<ReturnType<typeof createCliRenderer>> | null = null;
  private state: RalphTUIState;
  private config: RalphTUIConfig;
  private updateInterval: ReturnType<typeof setInterval> | null = null;
  private startTime: number = Date.now();
  private isTTY: boolean;

  constructor(initialState: Partial<RalphTUIState> = {}, config: RalphTUIConfig = {}) {
    this.isTTY = process.stdout.isTTY ?? false;
    this.state = {
      iteration: 1,
      maxIterations: 0,
      minIterations: 1,
      elapsedMs: 0,
      status: "idle",
      agent: "OpenCode",
      model: "",
      prompt: "",
      completionPromise: "COMPLETE",
      tasksMode: false,
      taskPromise: "READY_FOR_NEXT_TASK",
      toolCounts: new Map(),
      outputLines: [],
      errors: [],
      filesModified: [],
      ...initialState,
    };
    this.config = config;
  }

  async start(): Promise<void> {
    // Handle Ctrl+C
    process.on("SIGINT", () => {
      this.config.onStop?.();
      this.stop();
    });

    this.startTime = Date.now();

    // Only use full TUI in interactive TTY mode
    if (this.isTTY) {
      this.renderer = await createCliRenderer({
        exitOnCtrlC: false,
      });
      this.render();

      // Update elapsed time every second
      this.updateInterval = setInterval(() => {
        if (this.state.status === "running") {
          this.state.elapsedMs = Date.now() - this.startTime;
          this.render();
        }
      }, 1000);
    } else {
      // CLI fallback mode - print header
      this.printCliHeader();
    }
  }

  private printCliHeader(): void {
    console.log(`
╔══════════════════════════════════════════════════════════════════╗
║                    🐽 Ralph Wiggum TUI                           ║
╚══════════════════════════════════════════════════════════════════╝

Agent: ${this.state.agent}${this.state.model ? ` | Model: ${this.state.model}` : ''}
Task: ${truncate(this.state.prompt, 60)}
Promise: ${this.state.completionPromise}
`);
  }

  updateState(newState: Partial<RalphTUIState>): void {
    const oldStatus = this.state.status;
    this.state = { ...this.state, ...newState };
    if (newState.status === "running" && oldStatus !== "running") {
      this.startTime = Date.now();
    }

    if (this.isTTY) {
      this.render();
    } else if (newState.status && newState.status !== oldStatus) {
      // CLI mode: print status changes
      const statusIcon = newState.status === "running" ? "🔄" :
                         newState.status === "completed" ? "✅" :
                         newState.status === "stopped" ? "⏹️" : "⏸️";
      console.log(`\n${statusIcon} Status: ${newState.status.toUpperCase()}`);
    }
  }

  addOutput(line: string): void {
    this.state.outputLines.push(line);
    // Keep only last 100 lines
    if (this.state.outputLines.length > 100) {
      this.state.outputLines = this.state.outputLines.slice(-100);
    }

    if (this.isTTY) {
      this.render();
    } else {
      // CLI mode: print output directly
      console.log(line);
    }
  }

  addTool(toolName: string): void {
    const current = this.state.toolCounts.get(toolName) || 0;
    this.state.toolCounts.set(toolName, current + 1);

    if (this.isTTY) {
      this.render();
    }
    // CLI mode: don't print every tool call, summary will be shown
  }

  resetIteration(): void {
    const oldToolSummary = formatToolSummary(this.state.toolCounts);
    this.state.toolCounts = new Map();
    this.state.outputLines = [];
    this.startTime = Date.now();

    if (this.isTTY) {
      this.render();
    } else {
      // CLI mode: print iteration summary
      if (oldToolSummary !== "none") {
        console.log(`Tools used: ${oldToolSummary}`);
      }
      console.log(`\n${"─".repeat(60)}`);
      console.log(`🔄 Iteration ${this.state.iteration}`);
      console.log(`${"─".repeat(60)}`);
    }
  }

  private render(): void {
    if (!this.renderer || !this.isTTY) return;

    const { state } = this;
    const statusIcon = state.status === "running" ? "🔄" :
                       state.status === "completed" ? "✅" :
                       state.status === "stopped" ? "⏹️" : "⏸️";

    const iterInfo = state.maxIterations > 0
      ? `${state.iteration} / ${state.maxIterations}`
      : `${state.iteration}`;

    // Clear and rebuild UI
    this.renderer.root.clear();

    // Main container
    this.renderer.root.add(
      Box(
        { flexDirection: "column", width: "100%", height: "100%" },

        // Header
        Box(
          {
            borderStyle: "rounded",
            padding: 1,
            flexDirection: "column",
            borderColor: COLORS.primary,
          },
          Box(
            { flexDirection: "row", justifyContent: "space-between" },
            Text({ content: "🐽 Ralph Wiggum TUI", fg: COLORS.primary, bold: true }),
            Text({ content: `${statusIcon} ${state.status.toUpperCase()}`, fg: state.status === "running" ? COLORS.success : COLORS.muted }),
          ),
          Box(
            { flexDirection: "row", gap: 2, marginTop: 1 },
            Text({ content: `Iteration: ${iterInfo}`, fg: COLORS.white }),
            Text({ content: `Elapsed: ${formatDuration(state.elapsedMs)}`, fg: COLORS.cyan }),
            Text({ content: `Agent: ${state.agent}`, fg: COLORS.magenta }),
          ),
          state.model ? Text({ content: `Model: ${state.model}`, fg: COLORS.muted }) : null,
        ),

        // Task info
        Box(
          {
            borderStyle: "single",
            padding: 1,
            marginTop: 1,
            borderColor: COLORS.warning,
          },
          Text({ content: "📋 Task", fg: COLORS.warning, bold: true }),
          Text({ content: truncate(state.prompt, 70), fg: COLORS.white, marginTop: 1 }),
          Box(
            { flexDirection: "row", gap: 2, marginTop: 1 },
            Text({ content: `Promise: ${state.completionPromise}`, fg: COLORS.muted }),
            state.tasksMode ? Text({ content: `Task Promise: ${state.taskPromise}`, fg: COLORS.muted }) : null,
          ),
        ),

        // Tools summary
        Box(
          {
            borderStyle: "single",
            padding: 1,
            marginTop: 1,
            borderColor: COLORS.cyan,
          },
          Text({ content: "🔧 Tools", fg: COLORS.cyan, bold: true }),
          Text({ content: formatToolSummary(state.toolCounts), fg: COLORS.white, marginTop: 1 }),
        ),

        // Output area
        Box(
          {
            borderStyle: "single",
            padding: 1,
            marginTop: 1,
            flexGrow: 1,
            overflow: "hidden",
            borderColor: COLORS.muted,
          },
          Text({ content: "📤 Output", fg: COLORS.muted, bold: true }),
          ...state.outputLines.slice(-10).map((line, i) =>
            Text({ content: truncate(line, 76), fg: COLORS.white, key: `output-${i}` })
          ),
        ),

        // Status bar
        Box(
          {
            borderStyle: "single",
            padding: 1,
            marginTop: 1,
            borderColor: COLORS.primary,
          },
          Box(
            { flexDirection: "row", justifyContent: "space-between" },
            Text({ content: "Ctrl+C: Stop", fg: COLORS.muted }),
            Text({ content: `Files modified: ${state.filesModified.length}`, fg: COLORS.muted }),
          ),
        ),
      )
    );
  }

  stop(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
    if (this.renderer) {
      this.renderer.destroy();
      this.renderer = null;
    }

    if (!this.isTTY) {
      // CLI mode: print final summary
      console.log(`\n${"═".repeat(60)}`);
      console.log(`Final Status: ${this.state.status.toUpperCase()}`);
      console.log(`Total iterations: ${this.state.iteration}`);
      console.log(`Elapsed: ${formatDuration(this.state.elapsedMs)}`);
      console.log(`Tools: ${formatToolSummary(this.state.toolCounts)}`);
      console.log(`${"═".repeat(60)}`);
    }
  }

  destroy(): void {
    this.stop();
  }
}

// Export factory function
export async function createRalphTUI(
  initialState: Partial<RalphTUIState> = {},
  config: RalphTUIConfig = {}
): Promise<RalphTUI> {
  const tui = new RalphTUI(initialState, config);
  await tui.start();
  return tui;
}
