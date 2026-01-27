#!/usr/bin/env bun
// @bun
var __require = import.meta.require;

// ralph.ts
var {$ } = globalThis.Bun;
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync } from "fs";
import { join } from "path";
var VERSION = "1.1.0";
var stateDir = join(process.cwd(), ".ralph");
var statePath = join(stateDir, "ralph-loop.state.json");
var contextPath = join(stateDir, "ralph-context.md");
var historyPath = join(stateDir, "ralph-history.json");
var tasksPath = join(stateDir, "ralph-tasks.md");
var AGENTS = {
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
    buildEnv: (options) => {
      const env = { ...process.env };
      if (options.filterPlugins || options.allowAllPermissions) {
        env.OPENCODE_CONFIG = ensureRalphConfig({
          filterPlugins: options.filterPlugins,
          allowAllPermissions: options.allowAllPermissions
        });
      }
      return env;
    },
    parseToolOutput: (line) => {
      const match = stripAnsi(line).match(/^\|\s{2}([A-Za-z0-9_-]+)/);
      return match ? match[1] : null;
    },
    configName: "OpenCode"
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
    parseToolOutput: (line) => {
      const match = stripAnsi(line).match(/(?:Using|Called|Tool:)\s+([A-Za-z0-9_-]+)/i);
      return match ? match[1] : null;
    },
    configName: "Claude Code"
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
    parseToolOutput: (line) => {
      const match = stripAnsi(line).match(/(?:Tool:|Using|Calling|Running)\s+([A-Za-z0-9_-]+)/i);
      return match ? match[1] : null;
    },
    configName: "Codex"
  }
};
var args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  console.log(`
Ralph Wiggum Loop - Iterative AI development with AI agents

Usage:
  ralph "<prompt>" [options]
  ralph --prompt-file <path> [options]

Arguments:
  prompt              Task description for the AI to work on

Options:
  --agent AGENT       AI agent to use: opencode (default), claude-code, codex
  --min-iterations N  Minimum iterations before completion allowed (default: 1)
  --max-iterations N  Maximum iterations before stopping (default: unlimited)
  --completion-promise TEXT  Phrase that signals completion (default: COMPLETE)
  --tasks, -t         Enable Tasks Mode for structured task tracking
  --task-promise TEXT Phrase that signals task completion (default: READY_FOR_NEXT_TASK)
  --model MODEL       Model to use (agent-specific, e.g., anthropic/claude-sonnet)
  --prompt-file, --file, -f  Read prompt content from a file
  --no-stream         Buffer agent output and print at the end
  --verbose-tools     Print every tool line (disable compact tool summary)
  --no-plugins        Disable non-auth OpenCode plugins for this run (opencode only)
  --no-commit         Don't auto-commit after each iteration
  --allow-all         Auto-approve all tool permissions (default: on)
  --no-allow-all      Require interactive permission prompts
  --version, -v       Show version
  --help, -h          Show this help

Commands:
  --status            Show current Ralph loop status and history
  --status --tasks    Show status including current task list
  --add-context TEXT  Add context for the next iteration (or edit .ralph/ralph-context.md)
  --clear-context     Clear any pending context
  --list-tasks        Display the current task list with indices
  --add-task "desc"   Add a new task to the list
  --remove-task N     Remove task at index N (including subtasks)

Examples:
  ralph "Build a REST API for todos"
  ralph "Fix the auth bug" --max-iterations 10
  ralph "Add tests" --completion-promise "ALL TESTS PASS" --model openai/gpt-5.1
  ralph "Fix the bug" --agent codex --model gpt-5-codex
  ralph --prompt-file ./prompt.md --max-iterations 5
  ralph --status                                        # Check loop status
  ralph --add-context "Focus on the auth module first"  # Add hint for next iteration

How it works:
  1. Sends your prompt to the selected AI agent
  2. AI agent works on the task
  3. Checks output for completion promise
  4. If not complete, repeats with same prompt
  5. AI sees its previous work in files
  6. Continues until promise detected or max iterations

To stop manually: Ctrl+C

Learn more: https://ghuntley.com/ralph/
`);
  process.exit(0);
}
if (args.includes("--version") || args.includes("-v")) {
  console.log(`ralph ${VERSION}`);
  process.exit(0);
}
function loadHistory() {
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
function saveHistory(history) {
  if (!existsSync(stateDir)) {
    mkdirSync(stateDir, { recursive: true });
  }
  writeFileSync(historyPath, JSON.stringify(history, null, 2));
}
function clearHistory() {
  if (existsSync(historyPath)) {
    try {
      __require("fs").unlinkSync(historyPath);
    } catch {}
  }
}
if (args.includes("--status")) {
  const state = loadState();
  const history = loadHistory();
  const context = existsSync(contextPath) ? readFileSync(contextPath, "utf-8").trim() : null;
  const showTasks = args.includes("--tasks") || args.includes("-t") || state?.tasksMode;
  console.log(`
\u2554\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2557
\u2551                    Ralph Wiggum Status                           \u2551
\u255A\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u255D
`);
  if (state?.active) {
    const elapsed = Date.now() - new Date(state.startedAt).getTime();
    const elapsedStr = formatDurationLong(elapsed);
    console.log(`\uD83D\uDD04 ACTIVE LOOP`);
    console.log(`   Iteration:    ${state.iteration}${state.maxIterations > 0 ? ` / ${state.maxIterations}` : " (unlimited)"}`);
    console.log(`   Started:      ${state.startedAt}`);
    console.log(`   Elapsed:      ${elapsedStr}`);
    console.log(`   Promise:      ${state.completionPromise}`);
    const agentLabel = state.agent ? AGENTS[state.agent]?.configName ?? state.agent : "OpenCode";
    console.log(`   Agent:        ${agentLabel}`);
    if (state.model)
      console.log(`   Model:        ${state.model}`);
    if (state.tasksMode) {
      console.log(`   Tasks Mode:   ENABLED`);
      console.log(`   Task Promise: ${state.taskPromise}`);
    }
    console.log(`   Prompt:       ${state.prompt.substring(0, 60)}${state.prompt.length > 60 ? "..." : ""}`);
  } else {
    console.log(`\u23F9\uFE0F  No active loop`);
  }
  if (context) {
    console.log(`
\uD83D\uDCDD PENDING CONTEXT (will be injected next iteration):`);
    console.log(`   ${context.split(`
`).join(`
   `)}`);
  }
  if (showTasks) {
    if (existsSync(tasksPath)) {
      try {
        const tasksContent = readFileSync(tasksPath, "utf-8");
        const tasks = parseTasks(tasksContent);
        if (tasks.length > 0) {
          console.log(`
\uD83D\uDCCB CURRENT TASKS:`);
          for (let i = 0;i < tasks.length; i++) {
            const task = tasks[i];
            const statusIcon = task.status === "complete" ? "\u2705" : task.status === "in-progress" ? "\uD83D\uDD04" : "\u23F8\uFE0F";
            console.log(`   ${i + 1}. ${statusIcon} ${task.text}`);
            for (const subtask of task.subtasks) {
              const subStatusIcon = subtask.status === "complete" ? "\u2705" : subtask.status === "in-progress" ? "\uD83D\uDD04" : "\u23F8\uFE0F";
              console.log(`      ${subStatusIcon} ${subtask.text}`);
            }
          }
          const complete = tasks.filter((t) => t.status === "complete").length;
          const inProgress = tasks.filter((t) => t.status === "in-progress").length;
          console.log(`
   Progress: ${complete}/${tasks.length} complete, ${inProgress} in progress`);
        } else {
          console.log(`
\uD83D\uDCCB CURRENT TASKS: (no tasks found)`);
        }
      } catch {
        console.log(`
\uD83D\uDCCB CURRENT TASKS: (error reading tasks)`);
      }
    } else {
      console.log(`
\uD83D\uDCCB CURRENT TASKS: (no tasks file found)`);
    }
  }
  if (history.iterations.length > 0) {
    console.log(`
\uD83D\uDCCA HISTORY (${history.iterations.length} iterations)`);
    console.log(`   Total time:   ${formatDurationLong(history.totalDurationMs)}`);
    const recent = history.iterations.slice(-5);
    console.log(`
   Recent iterations:`);
    for (const iter of recent) {
      const tools = Object.entries(iter.toolsUsed).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k}:${v}`).join(" ");
      const status = iter.completionDetected ? "\u2705" : iter.exitCode !== 0 ? "\u274C" : "\uD83D\uDD04";
      console.log(`   ${status} #${iter.iteration}: ${formatDurationLong(iter.durationMs)} | ${tools || "no tools"}`);
    }
    const struggle = history.struggleIndicators;
    const hasRepeatedErrors = Object.values(struggle.repeatedErrors).some((count) => count >= 2);
    if (struggle.noProgressIterations >= 3 || struggle.shortIterations >= 3 || hasRepeatedErrors) {
      console.log(`
\u26A0\uFE0F  STRUGGLE INDICATORS:`);
      if (struggle.noProgressIterations >= 3) {
        console.log(`   - No file changes in ${struggle.noProgressIterations} iterations`);
      }
      if (struggle.shortIterations >= 3) {
        console.log(`   - ${struggle.shortIterations} very short iterations (< 30s)`);
      }
      const topErrors = Object.entries(struggle.repeatedErrors).filter(([_, count]) => count >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3);
      for (const [error, count] of topErrors) {
        console.log(`   - Same error ${count}x: "${error.substring(0, 50)}..."`);
      }
      console.log(`
   \uD83D\uDCA1 Consider using: ralph --add-context "your hint here"`);
    }
  }
  console.log("");
  process.exit(0);
}
var addContextIdx = args.indexOf("--add-context");
if (addContextIdx !== -1) {
  const contextText = args[addContextIdx + 1];
  if (!contextText) {
    console.error("Error: --add-context requires a text argument");
    console.error('Usage: ralph --add-context "Your context or hint here"');
    process.exit(1);
  }
  if (!existsSync(stateDir)) {
    mkdirSync(stateDir, { recursive: true });
  }
  const timestamp = new Date().toISOString();
  const newEntry = `
## Context added at ${timestamp}
${contextText}
`;
  if (existsSync(contextPath)) {
    const existing = readFileSync(contextPath, "utf-8");
    writeFileSync(contextPath, existing + newEntry);
  } else {
    writeFileSync(contextPath, `# Ralph Loop Context
${newEntry}`);
  }
  console.log(`\u2705 Context added for next iteration`);
  console.log(`   File: ${contextPath}`);
  const state = loadState();
  if (state?.active) {
    console.log(`   Will be picked up in iteration ${state.iteration + 1}`);
  } else {
    console.log(`   Will be used when loop starts`);
  }
  process.exit(0);
}
if (args.includes("--clear-context")) {
  if (existsSync(contextPath)) {
    __require("fs").unlinkSync(contextPath);
    console.log(`\u2705 Context cleared`);
  } else {
    console.log(`\u2139\uFE0F  No pending context to clear`);
  }
  process.exit(0);
}
if (args.includes("--list-tasks")) {
  if (!existsSync(tasksPath)) {
    console.log("No tasks file found. Use --add-task to create your first task.");
    process.exit(0);
  }
  try {
    const tasksContent = readFileSync(tasksPath, "utf-8");
    const tasks = parseTasks(tasksContent);
    displayTasksWithIndices(tasks);
  } catch (error) {
    console.error("Error reading tasks file:", error);
    process.exit(1);
  }
  process.exit(0);
}
var addTaskIdx = args.indexOf("--add-task");
if (addTaskIdx !== -1) {
  const taskDescription = args[addTaskIdx + 1];
  if (!taskDescription) {
    console.error("Error: --add-task requires a description");
    console.error('Usage: ralph --add-task "Task description"');
    process.exit(1);
  }
  if (!existsSync(stateDir)) {
    mkdirSync(stateDir, { recursive: true });
  }
  try {
    let tasksContent = "";
    if (existsSync(tasksPath)) {
      tasksContent = readFileSync(tasksPath, "utf-8");
    } else {
      tasksContent = `# Ralph Tasks

`;
    }
    const newTaskContent = tasksContent.trimEnd() + `
` + `- [ ] ${taskDescription}
`;
    writeFileSync(tasksPath, newTaskContent);
    console.log(`\u2705 Task added: "${taskDescription}"`);
  } catch (error) {
    console.error("Error adding task:", error);
    process.exit(1);
  }
  process.exit(0);
}
var removeTaskIdx = args.indexOf("--remove-task");
if (removeTaskIdx !== -1) {
  const taskIndexStr = args[removeTaskIdx + 1];
  if (!taskIndexStr || isNaN(parseInt(taskIndexStr))) {
    console.error("Error: --remove-task requires a valid number");
    console.error("Usage: ralph --remove-task 3");
    process.exit(1);
  }
  const taskIndex = parseInt(taskIndexStr);
  if (!existsSync(tasksPath)) {
    console.error("Error: No tasks file found");
    process.exit(1);
  }
  try {
    const tasksContent = readFileSync(tasksPath, "utf-8");
    const tasks = parseTasks(tasksContent);
    if (taskIndex < 1 || taskIndex > tasks.length) {
      console.error(`Error: Task index ${taskIndex} is out of range (1-${tasks.length})`);
      process.exit(1);
    }
    const lines = tasksContent.split(`
`);
    const newLines = [];
    let inRemovedTask = false;
    let currentTaskLine = 0;
    for (const line of lines) {
      if (line.match(/^- \[/)) {
        currentTaskLine++;
        if (currentTaskLine === taskIndex) {
          inRemovedTask = true;
          continue;
        } else {
          inRemovedTask = false;
        }
      }
      if (inRemovedTask && line.match(/^\s+/) && line.trim() !== "") {
        continue;
      }
      newLines.push(line);
    }
    writeFileSync(tasksPath, newLines.join(`
`));
    console.log(`\u2705 Removed task ${taskIndex} and its subtasks`);
  } catch (error) {
    console.error("Error removing task:", error);
    process.exit(1);
  }
  process.exit(0);
}
function formatDurationLong(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor(totalSeconds % 3600 / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${seconds}s`;
}
function parseTasks(content) {
  const tasks = [];
  const lines = content.split(`
`);
  let currentTask = null;
  for (const line of lines) {
    const topLevelMatch = line.match(/^- \[([ x\/])\]\s*(.+)/);
    if (topLevelMatch) {
      if (currentTask) {
        tasks.push(currentTask);
      }
      const [, statusChar, text] = topLevelMatch;
      let status = "todo";
      if (statusChar === "x")
        status = "complete";
      else if (statusChar === "/")
        status = "in-progress";
      currentTask = { text, status, subtasks: [], originalLine: line };
      continue;
    }
    const subtaskMatch = line.match(/^\s+- \[([ x\/])\]\s*(.+)/);
    if (subtaskMatch && currentTask) {
      const [, statusChar, text] = subtaskMatch;
      let status = "todo";
      if (statusChar === "x")
        status = "complete";
      else if (statusChar === "/")
        status = "in-progress";
      currentTask.subtasks.push({ text, status, subtasks: [], originalLine: line });
    }
  }
  if (currentTask) {
    tasks.push(currentTask);
  }
  return tasks;
}
function displayTasksWithIndices(tasks) {
  if (tasks.length === 0) {
    console.log("No tasks found.");
    return;
  }
  console.log("Current tasks:");
  for (let i = 0;i < tasks.length; i++) {
    const task = tasks[i];
    const statusIcon = task.status === "complete" ? "\u2705" : task.status === "in-progress" ? "\uD83D\uDD04" : "\u23F8\uFE0F";
    console.log(`${i + 1}. ${statusIcon} ${task.text}`);
    for (const subtask of task.subtasks) {
      const subStatusIcon = subtask.status === "complete" ? "\u2705" : subtask.status === "in-progress" ? "\uD83D\uDD04" : "\u23F8\uFE0F";
      console.log(`   ${subStatusIcon} ${subtask.text}`);
    }
  }
}
function findCurrentTask(tasks) {
  for (const task of tasks) {
    if (task.status === "in-progress") {
      return task;
    }
  }
  return null;
}
function findNextTask(tasks) {
  for (const task of tasks) {
    if (task.status === "todo") {
      return task;
    }
  }
  return null;
}
function allTasksComplete(tasks) {
  return tasks.length > 0 && tasks.every((t) => t.status === "complete");
}
var prompt = "";
var minIterations = 1;
var maxIterations = 0;
var completionPromise = "COMPLETE";
var tasksMode = false;
var taskPromise = "READY_FOR_NEXT_TASK";
var model = "";
var agentType = "opencode";
var autoCommit = true;
var disablePlugins = false;
var allowAllPermissions = true;
var promptFile = "";
var streamOutput = true;
var verboseTools = false;
var promptSource = "";
var promptParts = [];
for (let i = 0;i < args.length; i++) {
  const arg = args[i];
  if (arg === "--agent") {
    const val = args[++i];
    if (!val || !["opencode", "claude-code", "codex"].includes(val)) {
      console.error("Error: --agent requires: 'opencode', 'claude-code', or 'codex'");
      process.exit(1);
    }
    agentType = val;
  } else if (arg === "--min-iterations") {
    const val = args[++i];
    if (!val || isNaN(parseInt(val))) {
      console.error("Error: --min-iterations requires a number");
      process.exit(1);
    }
    minIterations = parseInt(val);
  } else if (arg === "--max-iterations") {
    const val = args[++i];
    if (!val || isNaN(parseInt(val))) {
      console.error("Error: --max-iterations requires a number");
      process.exit(1);
    }
    maxIterations = parseInt(val);
  } else if (arg === "--completion-promise") {
    const val = args[++i];
    if (!val) {
      console.error("Error: --completion-promise requires a value");
      process.exit(1);
    }
    completionPromise = val;
  } else if (arg === "--tasks" || arg === "-t") {
    tasksMode = true;
  } else if (arg === "--task-promise") {
    const val = args[++i];
    if (!val) {
      console.error("Error: --task-promise requires a value");
      process.exit(1);
    }
    taskPromise = val;
  } else if (arg === "--model") {
    const val = args[++i];
    if (!val) {
      console.error("Error: --model requires a value");
      process.exit(1);
    }
    model = val;
  } else if (arg === "--prompt-file" || arg === "--file" || arg === "-f") {
    const val = args[++i];
    if (!val) {
      console.error("Error: --prompt-file requires a file path");
      process.exit(1);
    }
    promptFile = val;
  } else if (arg === "--no-stream") {
    streamOutput = false;
  } else if (arg === "--stream") {
    streamOutput = true;
  } else if (arg === "--verbose-tools") {
    verboseTools = true;
  } else if (arg === "--no-commit") {
    autoCommit = false;
  } else if (arg === "--no-plugins") {
    disablePlugins = true;
  } else if (arg === "--allow-all") {
    allowAllPermissions = true;
  } else if (arg === "--no-allow-all") {
    allowAllPermissions = false;
  } else if (arg.startsWith("-")) {
    console.error(`Error: Unknown option: ${arg}`);
    console.error("Run 'ralph --help' for available options");
    process.exit(1);
  } else {
    promptParts.push(arg);
  }
}
function readPromptFile(path) {
  if (!existsSync(path)) {
    console.error(`Error: Prompt file not found: ${path}`);
    process.exit(1);
  }
  try {
    const stat = statSync(path);
    if (!stat.isFile()) {
      console.error(`Error: Prompt path is not a file: ${path}`);
      process.exit(1);
    }
  } catch {
    console.error(`Error: Unable to stat prompt file: ${path}`);
    process.exit(1);
  }
  try {
    const content = readFileSync(path, "utf-8");
    if (!content.trim()) {
      console.error(`Error: Prompt file is empty: ${path}`);
      process.exit(1);
    }
    return content;
  } catch {
    console.error(`Error: Unable to read prompt file: ${path}`);
    process.exit(1);
  }
}
if (promptFile) {
  promptSource = promptFile;
  prompt = readPromptFile(promptFile);
} else if (promptParts.length === 1 && existsSync(promptParts[0])) {
  promptSource = promptParts[0];
  prompt = readPromptFile(promptParts[0]);
} else {
  prompt = promptParts.join(" ");
}
if (!prompt) {
  console.error("Error: No prompt provided");
  console.error('Usage: ralph "Your task description" [options]');
  console.error("Run 'ralph --help' for more information");
  process.exit(1);
}
if (maxIterations > 0 && minIterations > maxIterations) {
  console.error(`Error: --min-iterations (${minIterations}) cannot be greater than --max-iterations (${maxIterations})`);
  process.exit(1);
}
function saveState(state) {
  if (!existsSync(stateDir)) {
    mkdirSync(stateDir, { recursive: true });
  }
  writeFileSync(statePath, JSON.stringify(state, null, 2));
}
function loadState() {
  if (!existsSync(statePath)) {
    return null;
  }
  try {
    return JSON.parse(readFileSync(statePath, "utf-8"));
  } catch {
    return null;
  }
}
function clearState() {
  if (existsSync(statePath)) {
    try {
      __require("fs").unlinkSync(statePath);
    } catch {}
  }
}
function loadPluginsFromConfig(configPath) {
  if (!existsSync(configPath)) {
    return [];
  }
  try {
    const raw = readFileSync(configPath, "utf-8");
    const withoutBlock = raw.replace(/\/\*[\s\S]*?\*\//g, "");
    const withoutLine = withoutBlock.replace(/^\s*\/\/.*$/gm, "");
    const parsed = JSON.parse(withoutLine);
    const plugins = parsed?.plugin;
    return Array.isArray(plugins) ? plugins.filter((p) => typeof p === "string") : [];
  } catch {
    return [];
  }
}
function ensureRalphConfig(options) {
  if (!existsSync(stateDir)) {
    mkdirSync(stateDir, { recursive: true });
  }
  const configPath = join(stateDir, "ralph-opencode.config.json");
  const userConfigPath = join(process.env.XDG_CONFIG_HOME ?? join(process.env.HOME ?? "", ".config"), "opencode", "opencode.json");
  const projectConfigPath = join(process.cwd(), ".ralph", "opencode.json");
  const legacyProjectConfigPath = join(process.cwd(), ".opencode", "opencode.json");
  const config = {
    $schema: "https://opencode.ai/config.json"
  };
  if (options.filterPlugins) {
    const plugins = [
      ...loadPluginsFromConfig(userConfigPath),
      ...loadPluginsFromConfig(projectConfigPath),
      ...loadPluginsFromConfig(legacyProjectConfigPath)
    ];
    config.plugin = Array.from(new Set(plugins)).filter((p) => /auth/i.test(p));
  }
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
      external_directory: "allow"
    };
  }
  writeFileSync(configPath, JSON.stringify(config, null, 2));
  return configPath;
}
async function validateAgent(agent) {
  const path = Bun.which(agent.command);
  if (!path) {
    console.error(`Error: ${agent.configName} CLI ('${agent.command}') not found.`);
    process.exit(1);
  }
}
function loadContext() {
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
function clearContext() {
  if (existsSync(contextPath)) {
    try {
      __require("fs").unlinkSync(contextPath);
    } catch {}
  }
}
function buildPrompt(state, _agent) {
  const context = loadContext();
  const contextSection = context ? `
## Additional Context (added by user mid-loop)

${context}

---
` : "";
  if (state.tasksMode) {
    const tasksSection = getTasksModeSection(state);
    return `
# Ralph Wiggum Loop - Iteration ${state.iteration}

You are in an iterative development loop working through a task list.
${contextSection}${tasksSection}
## Your Main Goal

${state.prompt}

## Critical Rules

- Work on ONE task at a time from .ralph/ralph-tasks.md
- ONLY output <promise>${state.taskPromise}</promise> when the current task is complete and marked in ralph-tasks.md
- ONLY output <promise>${state.completionPromise}</promise> when ALL tasks are truly done
- Do NOT lie or output false promises to exit the loop
- If stuck, try a different approach
- Check your work before claiming completion

## Current Iteration: ${state.iteration}${state.maxIterations > 0 ? ` / ${state.maxIterations}` : " (unlimited)"} (min: ${state.minIterations ?? 1})

Tasks Mode: ENABLED - Work on one task at a time from ralph-tasks.md

Now, work on the current task. Good luck!
`.trim();
  }
  return `
# Ralph Wiggum Loop - Iteration ${state.iteration}

You are in an iterative development loop. Work on the task below until you can genuinely complete it.
${contextSection}
## Your Task

${state.prompt}

## Instructions

1. Read the current state of files to understand what's been done
2. Track your progress and plan remaining work
3. Make progress on the task
4. Run tests/verification if applicable
5. When the task is GENUINELY COMPLETE, output:
   <promise>${state.completionPromise}</promise>

## Critical Rules

- ONLY output <promise>${state.completionPromise}</promise> when the task is truly done
- Do NOT lie or output false promises to exit the loop
- If stuck, try a different approach
- Check your work before claiming completion
- The loop will continue until you succeed

## Current Iteration: ${state.iteration}${state.maxIterations > 0 ? ` / ${state.maxIterations}` : " (unlimited)"} (min: ${state.minIterations ?? 1})

Now, work on the task. Good luck!
`.trim();
}
function getTasksModeSection(state) {
  if (!existsSync(tasksPath)) {
    return `
## TASKS MODE: Enabled (no tasks file found)

Create .ralph/ralph-tasks.md with your task list, or use \`ralph --add-task "description"\` to add tasks.
`;
  }
  try {
    const tasksContent = readFileSync(tasksPath, "utf-8");
    const tasks = parseTasks(tasksContent);
    const currentTask = findCurrentTask(tasks);
    const nextTask = findNextTask(tasks);
    let taskInstructions = "";
    if (currentTask) {
      taskInstructions = `
\uD83D\uDD04 CURRENT TASK: "${currentTask.text}"
   Focus on completing this specific task.
   When done: Mark as [x] in .ralph/ralph-tasks.md and output <promise>${state.taskPromise}</promise>`;
    } else if (nextTask) {
      taskInstructions = `
\uD83D\uDCCD NEXT TASK: "${nextTask.text}"
   Mark as [/] in .ralph/ralph-tasks.md before starting.
   When done: Mark as [x] and output <promise>${state.taskPromise}</promise>`;
    } else if (allTasksComplete(tasks)) {
      taskInstructions = `
\u2705 ALL TASKS COMPLETE!
   Output <promise>${state.completionPromise}</promise> to finish.`;
    } else {
      taskInstructions = `
\uD83D\uDCCB No tasks found. Add tasks to .ralph/ralph-tasks.md or use \`ralph --add-task\``;
    }
    return `
## TASKS MODE: Working through task list

Current tasks from .ralph/ralph-tasks.md:
\`\`\`markdown
${tasksContent.trim()}
\`\`\`
${taskInstructions}

### Task Workflow
1. Find any task marked [/] (in progress). If none, pick the first [ ] task.
2. Mark the task as [/] in ralph-tasks.md before starting.
3. Complete the task.
4. Mark as [x] when verified complete.
5. Output <promise>${state.taskPromise}</promise> to move to the next task.
6. Only output <promise>${state.completionPromise}</promise> when ALL tasks are [x].

---
`;
  } catch {
    return `
## TASKS MODE: Error reading tasks file

Unable to read .ralph/ralph-tasks.md
`;
  }
}
function checkCompletion(output, promise) {
  const promisePattern = new RegExp(`<promise>\\s*${escapeRegex(promise)}\\s*</promise>`, "i");
  return promisePattern.test(output);
}
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function detectPlaceholderPluginError(output) {
  return output.includes("ralph-wiggum is not yet ready for use. This is a placeholder package.");
}
function stripAnsi(input) {
  return input.replace(/\x1B\[[0-9;]*m/g, "");
}
function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor(totalSeconds % 3600 / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
function formatToolSummary(toolCounts, maxItems = 6) {
  if (!toolCounts.size)
    return "";
  const entries = Array.from(toolCounts.entries()).sort((a, b) => b[1] - a[1]);
  const shown = entries.slice(0, maxItems);
  const remaining = entries.length - shown.length;
  const parts = shown.map(([name, count]) => `${name} ${count}`);
  if (remaining > 0) {
    parts.push(`+${remaining} more`);
  }
  return parts.join(" \u2022 ");
}
function collectToolSummaryFromText(text, agent) {
  const counts = new Map;
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    const tool = agent.parseToolOutput(line);
    if (tool) {
      counts.set(tool, (counts.get(tool) ?? 0) + 1);
    }
  }
  return counts;
}
function printIterationSummary(params) {
  const toolSummary = formatToolSummary(params.toolCounts);
  console.log(`
Iteration Summary`);
  console.log("\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500");
  console.log(`Iteration: ${params.iteration}`);
  console.log(`Elapsed:   ${formatDuration(params.elapsedMs)}`);
  if (toolSummary) {
    console.log(`Tools:     ${toolSummary}`);
  } else {
    console.log("Tools:     none");
  }
  console.log(`Exit code: ${params.exitCode}`);
  console.log(`Completion promise: ${params.completionDetected ? "detected" : "not detected"}`);
}
async function streamProcessOutput(proc, options) {
  const toolCounts = new Map;
  let stdoutText = "";
  let stderrText = "";
  let lastPrintedAt = Date.now();
  let lastActivityAt = Date.now();
  let lastToolSummaryAt = 0;
  const compactTools = options.compactTools;
  const parseToolOutput = options.agent.parseToolOutput;
  const maybePrintToolSummary = (force = false) => {
    if (!compactTools || toolCounts.size === 0)
      return;
    const now = Date.now();
    if (!force && now - lastToolSummaryAt < options.toolSummaryIntervalMs) {
      return;
    }
    const summary = formatToolSummary(toolCounts);
    if (summary) {
      console.log(`| Tools    ${summary}`);
      lastPrintedAt = Date.now();
      lastToolSummaryAt = Date.now();
    }
  };
  const handleLine = (line, isError) => {
    lastActivityAt = Date.now();
    const tool = parseToolOutput(line);
    if (tool) {
      toolCounts.set(tool, (toolCounts.get(tool) ?? 0) + 1);
      if (compactTools) {
        maybePrintToolSummary();
        return;
      }
    }
    if (line.length === 0) {
      console.log("");
      lastPrintedAt = Date.now();
      return;
    }
    if (isError) {
      console.error(line);
    } else {
      console.log(line);
    }
    lastPrintedAt = Date.now();
  };
  const streamText = async (stream, onText, isError) => {
    if (!stream)
      return;
    const reader = stream.getReader();
    const decoder = new TextDecoder;
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done)
        break;
      const text = decoder.decode(value, { stream: true });
      if (text.length > 0) {
        onText(text);
        buffer += text;
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          handleLine(line, isError);
        }
      }
    }
    const flushed = decoder.decode();
    if (flushed.length > 0) {
      onText(flushed);
      buffer += flushed;
    }
    if (buffer.length > 0) {
      handleLine(buffer, isError);
    }
  };
  const heartbeatTimer = setInterval(() => {
    const now = Date.now();
    if (now - lastPrintedAt >= options.heartbeatIntervalMs) {
      const elapsed = formatDuration(now - options.iterationStart);
      const sinceActivity = formatDuration(now - lastActivityAt);
      console.log(`\u23F3 working... elapsed ${elapsed} \xB7 last activity ${sinceActivity} ago`);
      lastPrintedAt = now;
    }
  }, options.heartbeatIntervalMs);
  try {
    await Promise.all([
      streamText(proc.stdout, (chunk) => {
        stdoutText += chunk;
      }, false),
      streamText(proc.stderr, (chunk) => {
        stderrText += chunk;
      }, true)
    ]);
  } finally {
    clearInterval(heartbeatTimer);
  }
  if (compactTools) {
    maybePrintToolSummary(true);
  }
  return { stdoutText, stderrText, toolCounts };
}
async function captureFileSnapshot() {
  const files = new Map;
  try {
    const status = await $`git status --porcelain`.text();
    const trackedFiles = await $`git ls-files`.text();
    const allFiles = new Set;
    for (const line of status.split(`
`)) {
      if (line.trim()) {
        allFiles.add(line.substring(3).trim());
      }
    }
    for (const file of trackedFiles.split(`
`)) {
      if (file.trim()) {
        allFiles.add(file.trim());
      }
    }
    for (const file of allFiles) {
      try {
        const hash = await $`git hash-object ${file} 2>/dev/null || stat -f '%m' ${file} 2>/dev/null || echo ''`.text();
        files.set(file, hash.trim());
      } catch {}
    }
  } catch {}
  return { files };
}
function getModifiedFilesSinceSnapshot(before, after) {
  const changedFiles = [];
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
function extractErrors(output) {
  const errors = [];
  const lines = output.split(`
`);
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower.includes("error:") || lower.includes("failed:") || lower.includes("exception:") || lower.includes("typeerror") || lower.includes("syntaxerror") || lower.includes("referenceerror") || lower.includes("test") && lower.includes("fail")) {
      const cleaned = line.trim().substring(0, 200);
      if (cleaned && !errors.includes(cleaned)) {
        errors.push(cleaned);
      }
    }
  }
  return errors.slice(0, 10);
}
async function runRalphLoop() {
  const existingState = loadState();
  if (existingState?.active) {
    console.error(`Error: A Ralph loop is already active (iteration ${existingState.iteration})`);
    console.error(`Started at: ${existingState.startedAt}`);
    console.error(`To cancel it, press Ctrl+C in its terminal or delete ${statePath}`);
    process.exit(1);
  }
  const agentConfig = AGENTS[agentType];
  await validateAgent(agentConfig);
  if (disablePlugins && agentConfig.type === "claude-code") {
    console.warn("Warning: --no-plugins has no effect with Claude Code agent");
  }
  if (disablePlugins && agentConfig.type === "codex") {
    console.warn("Warning: --no-plugins has no effect with Codex agent");
  }
  console.log(`
\u2554\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2557
\u2551                    Ralph Wiggum Loop                            \u2551
\u2551         Iterative AI Development with ${agentConfig.configName.padEnd(20, " ")}        \u2551
\u255A\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u255D
`);
  const state = {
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
    agent: agentType
  };
  saveState(state);
  if (tasksMode && !existsSync(tasksPath)) {
    if (!existsSync(stateDir)) {
      mkdirSync(stateDir, { recursive: true });
    }
    writeFileSync(tasksPath, `# Ralph Tasks

Add your tasks below using: \`ralph --add-task "description"\`
`);
    console.log(`\uD83D\uDCCB Created tasks file: ${tasksPath}`);
  }
  const history = {
    iterations: [],
    totalDurationMs: 0,
    struggleIndicators: { repeatedErrors: {}, noProgressIterations: 0, shortIterations: 0 }
  };
  saveHistory(history);
  const promptPreview = prompt.replace(/\s+/g, " ").substring(0, 80) + (prompt.length > 80 ? "..." : "");
  if (promptSource) {
    console.log(`Task: ${promptSource}`);
    console.log(`Preview: ${promptPreview}`);
  } else {
    console.log(`Task: ${promptPreview}`);
  }
  console.log(`Completion promise: ${completionPromise}`);
  if (tasksMode) {
    console.log(`Tasks mode: ENABLED`);
    console.log(`Task promise: ${taskPromise}`);
  }
  console.log(`Min iterations: ${minIterations}`);
  console.log(`Max iterations: ${maxIterations > 0 ? maxIterations : "unlimited"}`);
  console.log(`Agent: ${agentConfig.configName}`);
  if (model)
    console.log(`Model: ${model}`);
  if (disablePlugins && agentConfig.type === "opencode") {
    console.log("OpenCode plugins: non-auth plugins disabled");
  }
  if (allowAllPermissions)
    console.log("Permissions: auto-approve all tools");
  console.log("");
  console.log("Starting loop... (Ctrl+C to stop)");
  console.log("\u2550".repeat(68));
  let currentProc = null;
  let stopping = false;
  process.on("SIGINT", () => {
    if (stopping) {
      console.log(`
Force stopping...`);
      process.exit(1);
    }
    stopping = true;
    console.log(`
Gracefully stopping Ralph loop...`);
    if (currentProc) {
      try {
        currentProc.kill();
      } catch {}
    }
    clearState();
    console.log("Loop cancelled.");
    process.exit(0);
  });
  while (true) {
    if (maxIterations > 0 && state.iteration > maxIterations) {
      console.log(`
\u2554\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2557`);
      console.log(`\u2551  Max iterations (${maxIterations}) reached. Loop stopped.`);
      console.log(`\u2551  Total time: ${formatDurationLong(history.totalDurationMs)}`);
      console.log(`\u255A\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u255D`);
      clearState();
      break;
    }
    const iterInfo = maxIterations > 0 ? ` / ${maxIterations}` : "";
    const minInfo = minIterations > 1 && state.iteration < minIterations ? ` (min: ${minIterations})` : "";
    console.log(`
\uD83D\uDD04 Iteration ${state.iteration}${iterInfo}${minInfo}`);
    console.log("\u2500".repeat(68));
    const contextAtStart = loadContext();
    const snapshotBefore = await captureFileSnapshot();
    const fullPrompt = buildPrompt(state, agentConfig);
    const iterationStart = Date.now();
    try {
      const cmdArgs = agentConfig.buildArgs(fullPrompt, model, { allowAllPermissions });
      const env = agentConfig.buildEnv({
        filterPlugins: disablePlugins,
        allowAllPermissions
      });
      currentProc = Bun.spawn([agentConfig.command, ...cmdArgs], {
        env,
        stdin: "inherit",
        stdout: "pipe",
        stderr: "pipe"
      });
      const proc = currentProc;
      const exitCodePromise = proc.exited;
      let result = "";
      let stderr = "";
      let toolCounts = new Map;
      if (streamOutput) {
        const streamed = await streamProcessOutput(proc, {
          compactTools: !verboseTools,
          toolSummaryIntervalMs: 3000,
          heartbeatIntervalMs: 1e4,
          iterationStart,
          agent: agentConfig
        });
        result = streamed.stdoutText;
        stderr = streamed.stderrText;
        toolCounts = streamed.toolCounts;
      } else {
        const stdoutPromise = new Response(proc.stdout).text();
        const stderrPromise = new Response(proc.stderr).text();
        [result, stderr] = await Promise.all([stdoutPromise, stderrPromise]);
        toolCounts = collectToolSummaryFromText(`${result}
${stderr}`, agentConfig);
      }
      const exitCode = await exitCodePromise;
      currentProc = null;
      if (!streamOutput) {
        if (stderr) {
          console.error(stderr);
        }
        console.log(result);
      }
      const combinedOutput = `${result}
${stderr}`;
      const completionDetected = checkCompletion(combinedOutput, completionPromise);
      const taskCompletionDetected = tasksMode ? checkCompletion(combinedOutput, taskPromise) : false;
      const iterationDuration = Date.now() - iterationStart;
      printIterationSummary({
        iteration: state.iteration,
        elapsedMs: iterationDuration,
        toolCounts,
        exitCode,
        completionDetected
      });
      const snapshotAfter = await captureFileSnapshot();
      const filesModified = getModifiedFilesSinceSnapshot(snapshotBefore, snapshotAfter);
      const errors = extractErrors(combinedOutput);
      const iterationRecord = {
        iteration: state.iteration,
        startedAt: new Date(iterationStart).toISOString(),
        endedAt: new Date().toISOString(),
        durationMs: iterationDuration,
        toolsUsed: Object.fromEntries(toolCounts),
        filesModified,
        exitCode,
        completionDetected,
        errors
      };
      history.iterations.push(iterationRecord);
      history.totalDurationMs += iterationDuration;
      if (filesModified.length === 0) {
        history.struggleIndicators.noProgressIterations++;
      } else {
        history.struggleIndicators.noProgressIterations = 0;
      }
      if (iterationDuration < 30000) {
        history.struggleIndicators.shortIterations++;
      } else {
        history.struggleIndicators.shortIterations = 0;
      }
      if (errors.length === 0) {
        history.struggleIndicators.repeatedErrors = {};
      } else {
        for (const error of errors) {
          const key = error.substring(0, 100);
          history.struggleIndicators.repeatedErrors[key] = (history.struggleIndicators.repeatedErrors[key] || 0) + 1;
        }
      }
      saveHistory(history);
      const struggle = history.struggleIndicators;
      if (state.iteration > 2 && (struggle.noProgressIterations >= 3 || struggle.shortIterations >= 3)) {
        console.log(`
\u26A0\uFE0F  Potential struggle detected:`);
        if (struggle.noProgressIterations >= 3) {
          console.log(`   - No file changes in ${struggle.noProgressIterations} iterations`);
        }
        if (struggle.shortIterations >= 3) {
          console.log(`   - ${struggle.shortIterations} very short iterations`);
        }
        console.log(`   \uD83D\uDCA1 Tip: Use 'ralph --add-context "hint"' in another terminal to guide the agent`);
      }
      if (agentType === "opencode" && detectPlaceholderPluginError(combinedOutput)) {
        console.error(`
\u274C OpenCode tried to load the legacy 'ralph-wiggum' plugin. This package is CLI-only.`);
        console.error("Remove 'ralph-wiggum' from your opencode.json plugin list, or re-run with --no-plugins.");
        clearState();
        process.exit(1);
      }
      if (exitCode !== 0) {
        console.warn(`
\u26A0\uFE0F  ${agentConfig.configName} exited with code ${exitCode}. Continuing to next iteration.`);
      }
      if (taskCompletionDetected && !completionDetected) {
        console.log(`
\uD83D\uDD04 Task completion detected: <promise>${taskPromise}</promise>`);
        console.log(`   Moving to next task in iteration ${state.iteration + 1}...`);
      }
      if (completionDetected) {
        if (state.iteration < minIterations) {
          console.log(`
\u23F3 Completion promise detected, but minimum iterations (${minIterations}) not yet reached.`);
          console.log(`   Continuing to iteration ${state.iteration + 1}...`);
        } else {
          console.log(`
\u2554\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2557`);
          console.log(`\u2551  \u2705 Completion promise detected: <promise>${completionPromise}</promise>`);
          console.log(`\u2551  Task completed in ${state.iteration} iteration(s)`);
          console.log(`\u2551  Total time: ${formatDurationLong(history.totalDurationMs)}`);
          console.log(`\u255A\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u255D`);
          clearState();
          clearHistory();
          clearContext();
          break;
        }
      }
      if (contextAtStart) {
        console.log(`\uD83D\uDCDD Context was consumed this iteration`);
        clearContext();
      }
      if (autoCommit) {
        try {
          const status = await $`git status --porcelain`.text();
          if (status.trim()) {
            await $`git add -A`;
            await $`git commit -m "Ralph iteration ${state.iteration}: work in progress"`.quiet();
            console.log(`\uD83D\uDCDD Auto-committed changes`);
          }
        } catch {}
      }
      state.iteration++;
      saveState(state);
      await new Promise((r) => setTimeout(r, 1000));
    } catch (error) {
      if (currentProc) {
        try {
          currentProc.kill();
        } catch {}
        currentProc = null;
      }
      console.error(`
\u274C Error in iteration ${state.iteration}:`, error);
      console.log("Continuing to next iteration...");
      const iterationDuration = Date.now() - iterationStart;
      const errorRecord = {
        iteration: state.iteration,
        startedAt: new Date(iterationStart).toISOString(),
        endedAt: new Date().toISOString(),
        durationMs: iterationDuration,
        toolsUsed: {},
        filesModified: [],
        exitCode: -1,
        completionDetected: false,
        errors: [String(error).substring(0, 200)]
      };
      history.iterations.push(errorRecord);
      history.totalDurationMs += iterationDuration;
      saveHistory(history);
      state.iteration++;
      saveState(state);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}
runRalphLoop().catch((error) => {
  console.error("Fatal error:", error);
  clearState();
  process.exit(1);
});
