#!/usr/bin/env bun
/**
 * Ralph Dashboard - CLI Entry Point
 *
 * A TUI dashboard for the Ralph Wiggum Loop
 */

import { createRalphDashboard, DashboardOptions } from './src/dashboard';

// Parse command line arguments
function parseArgs(): DashboardOptions & { help?: boolean } {
  const args = process.argv.slice(2);
  const options: DashboardOptions & { help?: boolean } = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const nextArg = args[i + 1];

    switch (arg) {
      case '-h':
      case '--help':
        options.help = true;
        break;
      case '-p':
      case '--prompt':
        if (nextArg) {
          options.prompt = nextArg;
          i++;
        }
        break;
      case '-s':
      case '--spec':
      case '--file':
        if (nextArg) {
          options.promptFile = nextArg;
          i++;
        }
        break;
      case '-a':
      case '--agent':
        if (nextArg && ['opencode', 'claude-code', 'codex'].includes(nextArg)) {
          options.agent = nextArg as 'opencode' | 'claude-code' | 'codex';
          i++;
        }
        break;
      case '-m':
      case '--model':
        if (nextArg) {
          options.model = nextArg;
          i++;
        }
        break;
      case '-t':
      case '--tasks':
        options.tasksMode = true;
        break;
      case '--auto-start':
        options.autoStart = true;
        break;
    }
  }

  return options;
}

function showHelp(): void {
  console.log(`
╔══════════════════════════════════════════════════════════════════╗
║                     Ralph Dashboard                               ║
║              TUI Dashboard for Ralph Wiggum Loop                  ║
╚══════════════════════════════════════════════════════════════════╝

Usage: ralph-dashboard [options]

Options:
  -h, --help              Show this help message
  -p, --prompt <text>     Initial prompt to load
  -s, --spec <file>       Load prompt from spec file (SPEC.md, etc.)
  -a, --agent <name>      Agent to use (opencode, claude-code, codex)
  -m, --model <model>     Model to use (e.g., llamacpp/GLM-4.7-Flash)
  -t, --tasks             Enable tasks mode
  --auto-start            Automatically start the loop

Keyboard Shortcuts:
  1-5         Switch to tab (Run/Status/Tasks/Logs/Settings)
  Tab         Next tab
  S           Start loop (or show menu if no prompt)
  X           Stop loop
  N           New prompt (show file/input menu)
  R           Reload current spec file
  Q           Quit
  Ctrl+C      Stop loop / Quit

Startup Menu (when no prompt):
  F           Load from file (SPEC.md, PLAN.md, etc.)
  P           Enter prompt manually
  Q           Quit

Examples:
  ralph-dashboard                           # Interactive menu
  ralph-dashboard -s SPEC.md                # Load from spec file
  ralph-dashboard -s SPEC.md --auto-start   # Load and start immediately
  ralph-dashboard -p "Fix bug" -a opencode  # Direct prompt

Spec files detected: SPEC.md, PLAN.md, TASK.md, TODO.md, PROMPT.md, .ralph/*.md

Log files are saved to: .ralph/logs/

For more information, visit:
  https://github.com/Th0rgal/open-ralph-wiggum
`);
}

// Main entry
async function main(): Promise<void> {
  const options = parseArgs();

  if (options.help) {
    showHelp();
    process.exit(0);
  }

  // Check if TTY is available
  if (!process.stdout.isTTY) {
    console.error('Error: ralph-dashboard requires a TTY terminal.');
    console.error('Use "ralph" command for non-interactive mode.');
    process.exit(1);
  }

  try {
    const dashboard = createRalphDashboard(options);
    await dashboard.start();

    // Auto-start if requested
    if (options.autoStart && options.prompt) {
      // Give the TUI time to initialize, then start
      setTimeout(() => {
        dashboard['manager'].emit('action', 'startLoop');
      }, 100);
    }
  } catch (error) {
    console.error('Failed to start dashboard:', error);
    process.exit(1);
  }
}

main().catch(console.error);
