# 🐽 Ralph Wiggum TUI

> Terminal User Interface for the Ralph Wiggum iterative AI development loop

Built with [OpenTUI](https://opentui.com/) - the same TUI library used by [OpenCode](https://opencode.ai/).

## Features

- **Interactive TUI Mode**: Full-screen terminal interface with real-time updates
- **CLI Fallback**: Automatically falls back to CLI output for non-interactive terminals
- **Multi-Agent Support**: Works with OpenCode, Claude Code, and Codex
- **Local Model Support**: Use local models via llama.cpp
- **Real-time Progress**: Watch iteration progress, tool usage, and output in real-time

## Screenshots

### TUI Mode (Interactive Terminal)
```
╭────────────────────────────────────────────────────────────────╮
│ 🐽 Ralph Wiggum TUI                        🔄 RUNNING          │
│ Iteration: 2 / 5    Elapsed: 1:23    Agent: OpenCode          │
│ Model: llamacpp/GLM-4.7-Flash                                  │
╰────────────────────────────────────────────────────────────────╯
╭────────────────────────────────────────────────────────────────╮
│ 📋 Task                                                        │
│ Build a REST API with authentication                           │
│ Promise: COMPLETE                                              │
╰────────────────────────────────────────────────────────────────╯
╭────────────────────────────────────────────────────────────────╮
│ 🔧 Tools                                                       │
│ Read:5 Edit:3 Bash:2 Glob:1                                    │
╰────────────────────────────────────────────────────────────────╯
```

### CLI Mode (Non-Interactive)
```
╔══════════════════════════════════════════════════════════════════╗
║                    🐽 Ralph Wiggum TUI                           ║
╚══════════════════════════════════════════════════════════════════╝

Agent: Claude Code
Task: Fix the authentication bug
Promise: COMPLETE

────────────────────────────────────────────────────────────
🔄 Iteration 1
────────────────────────────────────────────────────────────
[Output from agent...]

✅ Status: COMPLETED
```

## Installation

### Prerequisites
- [Bun](https://bun.sh/) runtime
- One of: OpenCode, Claude Code, or Codex CLI

### Install
```bash
git clone https://github.com/Th0rgal/open-ralph-wiggum.git ralph-tui
cd ralph-tui
./install-tui.sh
```

### Manual Build
```bash
bun install
bun build ralph-tui.ts --outdir bin --target bun
```

## Usage

```bash
# Basic usage
ralph-tui "Build a REST API" --agent opencode

# With Claude Code
ralph-tui "Fix the bug" --agent claude-code --max-iterations 5

# With local model
ralph-tui "Add tests" --agent opencode --model llamacpp/GLM-4.7-Flash

# From prompt file
ralph-tui --prompt-file ./task.md --agent opencode
```

## Options

| Option | Description | Default |
|--------|-------------|---------|
| `--agent` | AI agent: `opencode`, `claude-code`, `codex` | `opencode` |
| `--model` | Model to use (e.g., `anthropic/claude-sonnet`) | Agent default |
| `--max-iterations` | Maximum iterations | Unlimited |
| `--min-iterations` | Minimum iterations before completion | 1 |
| `--completion-promise` | Phrase that signals completion | `COMPLETE` |
| `--tasks, -t` | Enable Tasks Mode | Off |
| `--task-promise` | Task completion phrase | `READY_FOR_NEXT_TASK` |
| `--prompt-file, -f` | Read prompt from file | - |
| `--no-commit` | Don't auto-commit changes | Auto-commit on |
| `--no-plugins` | Disable OpenCode plugins | Plugins on |
| `--allow-all` | Auto-approve permissions | On |
| `--no-allow-all` | Require permission prompts | - |

## How It Works

1. **Initialize**: Creates TUI interface and displays task information
2. **Execute**: Runs the AI agent with your prompt
3. **Stream**: Shows real-time output and tool usage
4. **Iterate**: Continues until completion promise detected or max iterations reached
5. **Complete**: Shows final summary and cleans up

## Architecture

```
ralph-tui.ts          # Main entry point
└── src/
    └── tui.ts        # TUI rendering with OpenTUI
        ├── TTY Mode   → Full-screen interactive interface
        └── CLI Mode   → Fallback for non-interactive terminals
```

## Differences from CLI Version

| Feature | CLI (`ralph`) | TUI (`ralph-tui`) |
|---------|---------------|-------------------|
| Interface | Text output | Full-screen TUI |
| Real-time updates | Limited | Yes |
| Progress visualization | Basic | Rich |
| Tool usage display | Text summary | Live counter |
| Terminal requirement | Any | TTY preferred |

## License

MIT

## Credits

- Based on [open-ralph-wiggum](https://github.com/Th0rgal/open-ralph-wiggum) by Th0rgal
- TUI powered by [OpenTUI](https://opentui.com/)
- Inspired by [ghuntley.com/ralph](https://ghuntley.com/ralph/)
