#!/usr/bin/env bun
/**
 * Ralph Wiggum TUI - Terminal User Interface Version
 * Built with OpenTUI, based on the CLI version
 */

import { $ } from "bun";
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync } from "fs";
import { join } from "path";
import { createRalphTUI, type RalphTUI, type RalphTUIState } from "./src/tui";

const VERSION = "1.1.0-tui";

// State and config paths
const stateDir = join(process.cwd(), ".ralph");
const statePath = join(stateDir, "ralph-loop.state.json");
const contextPath = join(stateDir, "ralph-context.md");
const historyPath = join(stateDir, "ralph-history.json");
const tasksPath = join(stateDir, "ralph-tasks.md");

type AgentType = "opencode" | "claude-code" | "codex";

interface AgentConfig {
  type: AgentType;
  command: string;
  buildArgs: (prompt: string, model: string, options?: { allowAllPermissions?: boolean }) => string[];
  buildEnv: (options: { filterPlugins?: boolean; allowAllPermissions?: boolean }) => Record<string, string>;
  parseToolOutput: (line: string) => string | null;
  configName: string;
}

const AGENTS: Record<AgentType, AgentConfig> = {
  opencode: {
    type: "opencode",
    command: "opencode",
    buildArgs: (promptText, modelName, _options) => {
      const cmdArgs = ["run"];
      if (modelName) {
        cmdArgs.push("-m", modelName);
      }
      cmdArgs.push(promptText);
      return cmdArgs;
    },
    buildEnv: options => {
      const env = { ...process.env };
      if (options.filterPlugins || options.allowAllPermissions) {
        env.OPENCODE_CONFIG = ensureRalphConfig({
          filterPlugins: options.filterPlugins,
          allowAllPermissions: options.allowAllPermissions,
        });
      }
      return env;
    },
    parseToolOutput: line => {
      const match = stripAnsi(line).match(/^\|\s{2}([A-Za-z0-9_-]+)/);
      return match ? match[1] : null;
    },
    configName: "OpenCode",
  },
  "claude-code": {
    type: "claude-code",
    command: "claude",
    buildArgs: (promptText, modelName, options) => {
      const cmdArgs = ["-p", promptText];
      if (modelName) {
        cmdArgs.push("--model", modelName);
      }
      if (options?.allowAllPermissions) {
        cmdArgs.push("--dangerously-skip-permissions");
      }
      return cmdArgs;
    },
    buildEnv: () => ({ ...process.env }),
    parseToolOutput: line => {
      const match = stripAnsi(line).match(/(?:Using|Called|Tool:)\s+([A-Za-z0-9_-]+)/i);
      return match ? match[1] : null;
    },
    configName: "Claude Code",
  },
  codex: {
    type: "codex",
    command: "codex",
    buildArgs: (promptText, modelName, options) => {
      const cmdArgs = ["exec"];
      if (modelName) {
        cmdArgs.push("--model", modelName);
      }
      if (options?.allowAllPermissions) {
        cmdArgs.push("--full-auto");
      }
      cmdArgs.push(promptText);
      return cmdArgs;
    },
    buildEnv: () => ({ ...process.env }),
    parseToolOutput: line => {
      const match = stripAnsi(line).match(/(?:Tool:|Using|Calling|Running)\s+([A-Za-z0-9_-]+)/i);
      return match ? match[1] : null;
    },
    configName: "Codex",
  },
};

// Parse CLI arguments
const args = process.argv.slice(2);

if (args.includes("--help") || args.includes("-h")) {
  console.log(`
Ralph Wiggum TUI - Terminal User Interface for Iterative AI Development

Usage:
  ralph-tui "<prompt>" [options]
  ralph-tui --prompt-file <path> [options]

Options:
  --agent AGENT           AI agent: opencode (default), claude-code, codex
  --min-iterations N      Minimum iterations before completion (default: 1)
  --max-iterations N      Maximum iterations (default: unlimited)
  --completion-promise    Phrase that signals completion (default: COMPLETE)
  --tasks, -t             Enable Tasks Mode
  --task-promise TEXT     Task completion phrase (default: READY_FOR_NEXT_TASK)
  --model MODEL           Model to use (e.g., anthropic/claude-sonnet)
  --prompt-file, -f       Read prompt from file
  --no-plugins            Disable OpenCode plugins
  --no-commit             Don't auto-commit
  --allow-all             Auto-approve permissions (default: on)
  --no-allow-all          Require permission prompts
  --version, -v           Show version
  --help, -h              Show this help

Examples:
  ralph-tui "Build a REST API"
  ralph-tui "Fix auth bug" --agent claude-code --max-iterations 5
  ralph-tui --prompt-file ./task.md --model llamacpp/GLM-4.7-Flash
`);
  process.exit(0);
}

if (args.includes("--version") || args.includes("-v")) {
  console.log(`ralph-tui ${VERSION}`);
  process.exit(0);
}

// History tracking
interface IterationHistory {
  iteration: number;
  startedAt: string;
  endedAt: string;
  durationMs: number;
  toolsUsed: Record<string, number>;
  filesModified: string[];
  exitCode: number;
  completionDetected: boolean;
  errors: string[];
}

interface RalphHistory {
  iterations: IterationHistory[];
  totalDurationMs: number;
  struggleIndicators: {
    repeatedErrors: Record<string, number>;
    noProgressIterations: number;
    shortIterations: number;
  };
}

interface RalphState {
  active: boolean;
  iteration: number;
  minIterations: number;
  maxIterations: number;
  completionPromise: string;
  tasksMode: boolean;
  taskPromise: string;
  prompt: string;
  startedAt: string;
  model: string;
  agent: AgentType;
}

// Utility functions
function stripAnsi(input: string): string {
  return input.replace(/\x1B\[[0-9;]*m/g, "");
}

function loadHistory(): RalphHistory {
  if (!existsSync(historyPath)) {
    return {
      iterations: [],
      totalDurationMs: 0,
      struggleIndicators: { repeatedErrors: {}, noProgressIterations: 0, shortIterations: 0 }
    };
  }
  try {
    return JSON.parse(readFileSync(historyPath, "utf-8"));
  } catch {
    return {
      iterations: [],
      totalDurationMs: 0,
      struggleIndicators: { repeatedErrors: {}, noProgressIterations: 0, shortIterations: 0 }
    };
  }
}

function saveHistory(history: RalphHistory): void {
  if (!existsSync(stateDir)) {
    mkdirSync(stateDir, { recursive: true });
  }
  writeFileSync(historyPath, JSON.stringify(history, null, 2));
}

function clearHistory(): void {
  if (existsSync(historyPath)) {
    try {
      require("fs").unlinkSync(historyPath);
    } catch {}
  }
}

function saveState(state: RalphState): void {
  if (!existsSync(stateDir)) {
    mkdirSync(stateDir, { recursive: true });
  }
  writeFileSync(statePath, JSON.stringify(state, null, 2));
}

function loadState(): RalphState | null {
  if (!existsSync(statePath)) {
    return null;
  }
  try {
    return JSON.parse(readFileSync(statePath, "utf-8"));
  } catch {
    return null;
  }
}

function clearState(): void {
  if (existsSync(statePath)) {
    try {
      require("fs").unlinkSync(statePath);
    } catch {}
  }
}

function loadContext(): string | null {
  if (!existsSync(contextPath)) {
    return null;
  }
  try {
    const content = readFileSync(contextPath, "utf-8").trim();
    return content || null;
  } catch {
    return null;
  }
}

function clearContext(): void {
  if (existsSync(contextPath)) {
    try {
      require("fs").unlinkSync(contextPath);
    } catch {}
  }
}

function ensureRalphConfig(options: { filterPlugins?: boolean; allowAllPermissions?: boolean }): string {
  if (!existsSync(stateDir)) {
    mkdirSync(stateDir, { recursive: true });
  }
  const configPath = join(stateDir, "ralph-opencode.config.json");

  const config: Record<string, unknown> = {
    $schema: "https://opencode.ai/config.json",
  };

  if (options.allowAllPermissions) {
    config.permission = {
      read: "allow",
      edit: "allow",
      glob: "allow",
      grep: "allow",
      list: "allow",
      bash: "allow",
      task: "allow",
      webfetch: "allow",
      websearch: "allow",
      codesearch: "allow",
      todowrite: "allow",
      todoread: "allow",
      question: "allow",
      lsp: "allow",
      external_directory: "allow",
    };
  }

  writeFileSync(configPath, JSON.stringify(config, null, 2));
  return configPath;
}

async function validateAgent(agent: AgentConfig): Promise<void> {
  const path = Bun.which(agent.command);
  if (!path) {
    console.error(`Error: ${agent.configName} CLI ('${agent.command}') not found.`);
    process.exit(1);
  }
}

function buildPrompt(state: RalphState): string {
  const context = loadContext();
  const contextSection = context
    ? `\n## Additional Context\n\n${context}\n\n---\n`
    : "";

  return `
# Ralph Wiggum Loop - Iteration ${state.iteration}

You are in an iterative development loop. Work on the task below until complete.
${contextSection}
## Your Task

${state.prompt}

## Instructions

1. Read current state of files
2. Track progress and plan remaining work
3. Make progress on the task
4. Run tests/verification if applicable
5. When GENUINELY COMPLETE, output: <promise>${state.completionPromise}</promise>

## Critical Rules

- ONLY output <promise>${state.completionPromise}</promise> when truly done
- Do NOT lie or output false promises
- If stuck, try a different approach
- Check your work before claiming completion

## Current Iteration: ${state.iteration}${state.maxIterations > 0 ? ` / ${state.maxIterations}` : " (unlimited)"} (min: ${state.minIterations})

Now, work on the task. Good luck!
`.trim();
}

function checkCompletion(output: string, promise: string): boolean {
  const promisePattern = new RegExp(`<promise>\\s*${escapeRegex(promise)}\\s*</promise>`, "i");
  return promisePattern.test(output);
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractErrors(output: string): string[] {
  const errors: string[] = [];
  const lines = output.split("\n");

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (
      lower.includes("error:") ||
      lower.includes("failed:") ||
      lower.includes("exception:") ||
      lower.includes("typeerror") ||
      lower.includes("syntaxerror")
    ) {
      const cleaned = line.trim().substring(0, 200);
      if (cleaned && !errors.includes(cleaned)) {
        errors.push(cleaned);
      }
    }
  }

  return errors.slice(0, 10);
}

interface FileSnapshot {
  files: Map<string, string>;
}

async function captureFileSnapshot(): Promise<FileSnapshot> {
  const files = new Map<string, string>();
  try {
    const status = await $`git status --porcelain`.text();
    const trackedFiles = await $`git ls-files`.text();

    const allFiles = new Set<string>();
    for (const line of status.split("\n")) {
      if (line.trim()) {
        allFiles.add(line.substring(3).trim());
      }
    }
    for (const file of trackedFiles.split("\n")) {
      if (file.trim()) {
        allFiles.add(file.trim());
      }
    }

    for (const file of allFiles) {
      try {
        const hash = await $`git hash-object ${file} 2>/dev/null || echo ''`.text();
        files.set(file, hash.trim());
      } catch {}
    }
  } catch {}
  return { files };
}

function getModifiedFilesSinceSnapshot(before: FileSnapshot, after: FileSnapshot): string[] {
  const changedFiles: string[] = [];
  for (const [file, hash] of after.files) {
    const prevHash = before.files.get(file);
    if (prevHash !== hash) {
      changedFiles.push(file);
    }
  }
  for (const [file] of before.files) {
    if (!after.files.has(file)) {
      changedFiles.push(file);
    }
  }
  return changedFiles;
}

// Parse options
let prompt = "";
let minIterations = 1;
let maxIterations = 0;
let completionPromise = "COMPLETE";
let tasksMode = false;
let taskPromise = "READY_FOR_NEXT_TASK";
let model = "";
let agentType: AgentType = "opencode";
let autoCommit = true;
let disablePlugins = false;
let allowAllPermissions = true;
let promptFile = "";

const promptParts: string[] = [];

for (let i = 0; i < args.length; i++) {
  const arg = args[i];

  if (arg === "--agent") {
    const val = args[++i];
    if (!val || !["opencode", "claude-code", "codex"].includes(val)) {
      console.error("Error: --agent requires: 'opencode', 'claude-code', or 'codex'");
      process.exit(1);
    }
    agentType = val as AgentType;
  } else if (arg === "--min-iterations") {
    minIterations = parseInt(args[++i]) || 1;
  } else if (arg === "--max-iterations") {
    maxIterations = parseInt(args[++i]) || 0;
  } else if (arg === "--completion-promise") {
    completionPromise = args[++i] || "COMPLETE";
  } else if (arg === "--tasks" || arg === "-t") {
    tasksMode = true;
  } else if (arg === "--task-promise") {
    taskPromise = args[++i] || "READY_FOR_NEXT_TASK";
  } else if (arg === "--model") {
    model = args[++i] || "";
  } else if (arg === "--prompt-file" || arg === "--file" || arg === "-f") {
    promptFile = args[++i] || "";
  } else if (arg === "--no-commit") {
    autoCommit = false;
  } else if (arg === "--no-plugins") {
    disablePlugins = true;
  } else if (arg === "--allow-all") {
    allowAllPermissions = true;
  } else if (arg === "--no-allow-all") {
    allowAllPermissions = false;
  } else if (!arg.startsWith("-")) {
    promptParts.push(arg);
  }
}

// Load prompt
if (promptFile) {
  if (!existsSync(promptFile)) {
    console.error(`Error: Prompt file not found: ${promptFile}`);
    process.exit(1);
  }
  prompt = readFileSync(promptFile, "utf-8");
} else if (promptParts.length === 1 && existsSync(promptParts[0])) {
  prompt = readFileSync(promptParts[0], "utf-8");
} else {
  prompt = promptParts.join(" ");
}

if (!prompt) {
  console.error("Error: No prompt provided");
  console.error("Usage: ralph-tui \"Your task\" [options]");
  process.exit(1);
}

// Main TUI loop
async function runRalphTUI(): Promise<void> {
  const existingState = loadState();
  if (existingState?.active) {
    console.error(`Error: A Ralph loop is already active (iteration ${existingState.iteration})`);
    process.exit(1);
  }

  const agentConfig = AGENTS[agentType];
  await validateAgent(agentConfig);

  // Initialize state
  const state: RalphState = {
    active: true,
    iteration: 1,
    minIterations,
    maxIterations,
    completionPromise,
    tasksMode,
    taskPromise,
    prompt,
    startedAt: new Date().toISOString(),
    model,
    agent: agentType,
  };
  saveState(state);

  // Initialize history
  const history: RalphHistory = {
    iterations: [],
    totalDurationMs: 0,
    struggleIndicators: { repeatedErrors: {}, noProgressIterations: 0, shortIterations: 0 }
  };
  saveHistory(history);

  // Create TUI
  let tui: RalphTUI | null = null;
  let stopping = false;
  let currentProc: ReturnType<typeof Bun.spawn> | null = null;

  try {
    tui = await createRalphTUI({
      iteration: state.iteration,
      maxIterations,
      minIterations,
      status: "running",
      agent: agentConfig.configName,
      model,
      prompt,
      completionPromise,
      tasksMode,
      taskPromise,
    }, {
      onStop: () => {
        stopping = true;
        if (currentProc) {
          try { currentProc.kill(); } catch {}
        }
      }
    });

    // Main loop
    while (!stopping) {
      if (maxIterations > 0 && state.iteration > maxIterations) {
        tui.updateState({ status: "stopped" });
        tui.addOutput(`Max iterations (${maxIterations}) reached.`);
        break;
      }

      tui.resetIteration();
      tui.updateState({
        iteration: state.iteration,
        status: "running",
      });
      tui.addOutput(`Starting iteration ${state.iteration}...`);

      const snapshotBefore = await captureFileSnapshot();
      const fullPrompt = buildPrompt(state);
      const iterationStart = Date.now();

      try {
        const cmdArgs = agentConfig.buildArgs(fullPrompt, model, { allowAllPermissions });
        const env = agentConfig.buildEnv({
          filterPlugins: disablePlugins,
          allowAllPermissions,
        });

        currentProc = Bun.spawn([agentConfig.command, ...cmdArgs], {
          env,
          stdin: "inherit",
          stdout: "pipe",
          stderr: "pipe",
        });

        const proc = currentProc;
        let result = "";
        let stderr = "";

        // Stream stdout
        const stdoutReader = proc.stdout?.getReader();
        if (stdoutReader) {
          const decoder = new TextDecoder();
          let buffer = "";
          while (true) {
            const { value, done } = await stdoutReader.read();
            if (done) break;
            const text = decoder.decode(value, { stream: true });
            result += text;
            buffer += text;

            const lines = buffer.split(/\r?\n/);
            buffer = lines.pop() || "";

            for (const line of lines) {
              const tool = agentConfig.parseToolOutput(line);
              if (tool) {
                tui.addTool(tool);
              }
              if (line.trim()) {
                tui.addOutput(stripAnsi(line).substring(0, 80));
              }
            }
          }
          if (buffer.trim()) {
            tui.addOutput(stripAnsi(buffer).substring(0, 80));
          }
        }

        // Read stderr
        const stderrReader = proc.stderr?.getReader();
        if (stderrReader) {
          const decoder = new TextDecoder();
          while (true) {
            const { value, done } = await stderrReader.read();
            if (done) break;
            stderr += decoder.decode(value, { stream: true });
          }
        }

        const exitCode = await proc.exited;
        currentProc = null;

        const combinedOutput = `${result}\n${stderr}`;
        const completionDetected = checkCompletion(combinedOutput, completionPromise);
        const iterationDuration = Date.now() - iterationStart;

        // Update snapshot and history
        const snapshotAfter = await captureFileSnapshot();
        const filesModified = getModifiedFilesSinceSnapshot(snapshotBefore, snapshotAfter);
        const errors = extractErrors(combinedOutput);

        tui.updateState({ filesModified });

        const iterationRecord: IterationHistory = {
          iteration: state.iteration,
          startedAt: new Date(iterationStart).toISOString(),
          endedAt: new Date().toISOString(),
          durationMs: iterationDuration,
          toolsUsed: Object.fromEntries(tui["state"].toolCounts),
          filesModified,
          exitCode,
          completionDetected,
          errors,
        };

        history.iterations.push(iterationRecord);
        history.totalDurationMs += iterationDuration;
        saveHistory(history);

        if (completionDetected && state.iteration >= minIterations) {
          tui.updateState({ status: "completed" });
          tui.addOutput(`✅ Task completed in ${state.iteration} iteration(s)!`);
          clearState();
          clearHistory();
          clearContext();
          break;
        }

        // Auto-commit
        if (autoCommit && filesModified.length > 0) {
          try {
            await $`git add -A`;
            await $`git commit -m "Ralph iteration ${state.iteration}"`.quiet();
            tui.addOutput("📝 Auto-committed changes");
          } catch {}
        }

        state.iteration++;
        saveState(state);
        tui.addOutput(`Moving to iteration ${state.iteration}...`);

        await new Promise(r => setTimeout(r, 1000));

      } catch (error) {
        if (currentProc) {
          try { currentProc.kill(); } catch {}
          currentProc = null;
        }
        tui.addOutput(`❌ Error: ${String(error).substring(0, 50)}`);
        state.iteration++;
        saveState(state);
        await new Promise(r => setTimeout(r, 2000));
      }
    }

  } finally {
    // Wait a bit before cleanup so user can see final state
    await new Promise(r => setTimeout(r, 3000));
    tui?.destroy();
    if (!stopping) {
      clearState();
    }
  }
}

// Run
runRalphTUI().catch(error => {
  console.error("Fatal error:", error);
  clearState();
  process.exit(1);
});
