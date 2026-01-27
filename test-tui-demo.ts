#!/usr/bin/env bun
/**
 * Ralph TUI Demo - Quick test of TUI rendering
 */

import { createRalphTUI } from "./src/tui";

async function demo() {
  console.log("Starting Ralph TUI Demo...");

  const tui = await createRalphTUI({
    iteration: 1,
    maxIterations: 5,
    minIterations: 1,
    status: "running",
    agent: "OpenCode",
    model: "llamacpp/GLM-4.7-Flash",
    prompt: "Build a REST API with user authentication",
    completionPromise: "COMPLETE",
    tasksMode: false,
    taskPromise: "READY_FOR_NEXT_TASK",
  });

  // Simulate activity
  const tools = ["Read", "Glob", "Grep", "Edit", "Bash", "Write"];
  let iteration = 1;

  for (let i = 0; i < 15; i++) {
    await new Promise(r => setTimeout(r, 300));

    // Add random tool usage
    const tool = tools[Math.floor(Math.random() * tools.length)];
    tui.addTool(tool);

    // Add output
    tui.addOutput(`[${new Date().toLocaleTimeString()}] Processing step ${i + 1}...`);

    // Update iteration occasionally
    if (i === 5) {
      iteration = 2;
      tui.resetIteration();
      tui.updateState({ iteration: 2, status: "running" });
      tui.addOutput("Moving to iteration 2...");
    }
    if (i === 10) {
      iteration = 3;
      tui.resetIteration();
      tui.updateState({ iteration: 3, status: "running" });
      tui.addOutput("Moving to iteration 3...");
    }
  }

  // Show completion
  tui.updateState({ status: "completed" });
  tui.addOutput("✅ Task completed successfully!");

  // Wait to show final state
  await new Promise(r => setTimeout(r, 2000));

  tui.destroy();
  console.log("\nRalph TUI Demo completed!");
}

demo().catch(console.error);
