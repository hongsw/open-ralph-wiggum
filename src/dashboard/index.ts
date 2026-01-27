/**
 * Ralph Dashboard - Main Entry Point
 * Simple console-based UI (no OpenTUI)
 */

import * as readline from 'readline';
import { existsSync, readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { DashboardStateManager } from './state-manager';
import { LogRecorder } from './logger';
import { DashboardState, TabId, RunConfig, IterationHistory } from './types';
import { renderSimpleUI, renderStartupMenu, renderFileSelect, renderPromptInput, cleanupSimpleUI, pauseScreen, resumeScreen } from './simple-ui';
import { initI18n, t } from './i18n';

export type InputMode = 'normal' | 'startup-menu' | 'file-select' | 'prompt-input';

// Tab order for navigation
const TAB_ORDER: TabId[] = ['run', 'status', 'tasks', 'logs', 'settings'];

export interface SpecFile {
  name: string;
  path: string;
  preview: string;
}

export interface DashboardOptions {
  prompt?: string;
  promptFile?: string;
  agent?: 'opencode' | 'claude-code' | 'codex';
  model?: string;
  tasksMode?: boolean;
  autoStart?: boolean;
}

export class RalphDashboard {
  private manager: DashboardStateManager;
  private logger: LogRecorder;
  private timerInterval: any;
  private isRunning: boolean = false;
  private updateInterval: any;
  private startTime: number = Date.now();
  private rl: readline.Interface | null = null;

  // Input mode management
  private inputMode: InputMode = 'normal';
  private specFiles: SpecFile[] = [];
  private selectedFileIndex: number = 0;
  private menuSelectedIndex: number = 0;  // For startup menu navigation
  private promptBuffer: string = '';
  private autoStart: boolean = false;

  constructor(options: DashboardOptions = {}) {
    this.manager = new DashboardStateManager();
    this.logger = new LogRecorder({
      logDirectory: this.manager.getSettings().logDirectory,
      maxLogFiles: this.manager.getSettings().maxLogFiles,
      maxLogSizeKB: this.manager.getSettings().maxLogSizeKB,
    });

    this.autoStart = options.autoStart || false;

    // Load from file if specified
    if (options.promptFile) {
      const content = this.loadPromptFromFile(options.promptFile);
      if (content) {
        this.manager.updateRunConfig({ prompt: content, promptFile: options.promptFile });
      }
    }
    // Apply options to run config
    if (options.prompt) {
      this.manager.updateRunConfig({ prompt: options.prompt });
    }
    if (options.agent) {
      this.manager.updateRunConfig({ agent: options.agent });
    }
    if (options.model) {
      this.manager.updateRunConfig({ model: options.model });
    }
    if (options.tasksMode !== undefined) {
      this.manager.updateRunConfig({ tasksMode: options.tasksMode });
    }
  }

  private loadPromptFromFile(filepath: string): string | null {
    try {
      const fullPath = filepath.startsWith('/') ? filepath : join(process.cwd(), filepath);
      if (existsSync(fullPath)) {
        const content = readFileSync(fullPath, 'utf-8');
        this.manager.addLog('info', `Loaded prompt from ${filepath}`, 'system');
        return content.trim();
      }
      this.manager.addLog('error', `File not found: ${filepath}`, 'system');
      return null;
    } catch (err: any) {
      this.manager.addLog('error', `Failed to load file: ${err.message}`, 'system');
      return null;
    }
  }

  private detectSpecFiles(): SpecFile[] {
    const specPatterns = ['SPEC.md', 'spec.md', 'PLAN.md', 'plan.md', 'TASK.md', 'task.md', 'TODO.md', 'todo.md', 'PROMPT.md', 'prompt.md', 'README.md'];
    const files: SpecFile[] = [];

    try {
      const cwd = process.cwd();

      // Check common spec files
      for (const pattern of specPatterns) {
        const fullPath = join(cwd, pattern);
        if (existsSync(fullPath)) {
          const content = readFileSync(fullPath, 'utf-8');
          const preview = content.split('\n').slice(0, 3).join(' ').substring(0, 60);
          files.push({ name: pattern, path: fullPath, preview: preview + '...' });
        }
      }

      // Check .ralph directory for spec files
      const ralphDir = join(cwd, '.ralph');
      if (existsSync(ralphDir)) {
        const ralphFiles = readdirSync(ralphDir).filter(f => f.endsWith('.md') || f.endsWith('.txt'));
        for (const f of ralphFiles.slice(0, 5)) {
          const fullPath = join(ralphDir, f);
          const content = readFileSync(fullPath, 'utf-8');
          const preview = content.split('\n').slice(0, 3).join(' ').substring(0, 60);
          files.push({ name: `.ralph/${f}`, path: fullPath, preview: preview + '...' });
        }
      }
    } catch (err) {
      // Ignore errors
    }

    return files;
  }

  async start(): Promise<void> {
    // Initialize internationalization
    initI18n();

    // Load settings and apply defaults to run config
    await this.manager.loadSettings();
    this.manager.applySettingsToRunConfig();

    // Log startup
    this.manager.addLog('info', 'Ralph Dashboard started', 'system');

    // Detect spec files
    this.specFiles = this.detectSpecFiles();

    // Determine initial mode
    if (!this.manager.getRunConfig().prompt) {
      this.inputMode = 'startup-menu';
      this.manager.addLog('info', `Found ${this.specFiles.length} spec files`, 'system');
    } else if (this.autoStart) {
      // Auto-start if prompt is provided and autoStart is true
      setTimeout(() => this.startLoop(), 100);
    }

    // Setup keyboard input with keypress events
    this.setupKeyboardInput();

    // Handle exit
    process.on('SIGINT', () => this.quit());
    process.on('SIGTERM', () => this.quit());

    // Update interval
    this.updateInterval = setInterval(() => {
      if (this.manager.getLoopState().status === 'running') {
        this.manager.updateLoopState({ elapsedMs: Date.now() - this.startTime });
      }
      this.render();
    }, 500);

    // Initial render
    this.render();
  }

  private keyboardSetup = false;
  private keypressHandler = (str: string | undefined, key: readline.Key) => {
    this.handleKeypressEvent(str, key);
  };

  private setupKeyboardInput(): void {
    // Only setup once to avoid duplicate listeners
    if (!this.keyboardSetup) {
      // Use readline to emit keypress events (handles escape sequences properly)
      readline.emitKeypressEvents(process.stdin);

      // Listen for keypress events
      process.stdin.on('keypress', this.keypressHandler);

      this.keyboardSetup = true;
    }

    // Always ensure raw mode is enabled and stdin is flowing
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true);
    }
    process.stdin.resume();
  }

  private handleKeypressEvent(str: string | undefined, key: readline.Key): void {
    // Ctrl+C
    if (key && key.ctrl && key.name === 'c') {
      if (this.isRunning) {
        this.stopLoop();
      } else {
        this.quit();
      }
      return;
    }

    // Handle based on input mode
    switch (this.inputMode) {
      case 'startup-menu':
        this.handleStartupMenuKeyEvent(key, str);
        break;
      case 'file-select':
        this.handleFileSelectKeyEvent(key, str);
        break;
      case 'prompt-input':
        // Handled by readline
        break;
      default:
        this.handleNormalKeyEvent(key, str);
        break;
    }

    this.render();
  }

  private handleStartupMenuKeyEvent(key: readline.Key, str?: string): void {
    const name = key?.name?.toLowerCase() || str?.toLowerCase();

    // Arrow key navigation (menu has 3 items: file=0, prompt=1, quit=2)
    if (name === 'up' || name === 'k') {
      this.menuSelectedIndex = Math.max(0, this.menuSelectedIndex - 1);
    } else if (name === 'down' || name === 'j') {
      this.menuSelectedIndex = Math.min(2, this.menuSelectedIndex + 1);
    }
    // Enter to select current item
    else if (name === 'return') {
      this.executeMenuSelection();
    }
    // Direct key shortcuts
    else if (name === 'f') {
      this.menuSelectedIndex = 0;
      this.executeMenuSelection();
    } else if (name === 'p') {
      this.menuSelectedIndex = 1;
      this.executeMenuSelection();
    } else if (name === 'q') {
      this.quit();
    } else if (name === 'escape') {
      this.inputMode = 'normal';
    }
  }

  private executeMenuSelection(): void {
    switch (this.menuSelectedIndex) {
      case 0: // File
        if (this.specFiles.length > 0) {
          this.inputMode = 'file-select';
          this.selectedFileIndex = 0;
        } else {
          this.manager.addLog('warn', t('noSpecFilesFound'), 'system');
        }
        break;
      case 1: // Prompt
        this.inputMode = 'prompt-input';
        this.enterPromptInputMode();
        break;
      case 2: // Quit
        this.quit();
        break;
    }
  }

  private handleFileSelectKeyEvent(key: readline.Key, str?: string): void {
    const name = key?.name?.toLowerCase() || '';

    // Navigation
    if (name === 'up' || name === 'k') {
      this.selectedFileIndex = Math.max(0, this.selectedFileIndex - 1);
    } else if (name === 'down' || name === 'j') {
      this.selectedFileIndex = Math.min(this.specFiles.length - 1, this.selectedFileIndex + 1);
    }
    // Quick select with numbers
    else if (str && str >= '1' && str <= '9') {
      const idx = parseInt(str) - 1;
      if (idx < this.specFiles.length) {
        this.selectFile(idx);
      }
    }
    // Enter to select
    else if (name === 'return') {
      this.selectFile(this.selectedFileIndex);
    }
    // Escape or Backspace to go back
    else if (name === 'escape' || name === 'backspace') {
      this.inputMode = 'startup-menu';
    }
    // Q to quit
    else if (name === 'q') {
      this.quit();
    }
  }

  private handleNormalKeyEvent(key: readline.Key, str?: string): void {
    const name = key?.name?.toLowerCase() || str?.toLowerCase();

    // Arrow keys for tab navigation
    if (name === 'left') {
      this.manager.prevTab();
    } else if (name === 'right') {
      this.manager.nextTab();
    }

    // Number keys for tabs
    else if (str === '1') this.manager.setActiveTab('run');
    else if (str === '2') this.manager.setActiveTab('status');
    else if (str === '3') this.manager.setActiveTab('tasks');
    else if (str === '4') this.manager.setActiveTab('logs');
    else if (str === '5') this.manager.setActiveTab('settings');

    // Tab key
    else if (name === 'tab') {
      if (key?.shift) {
        this.manager.prevTab();
      } else {
        this.manager.nextTab();
      }
    }

    // Q to quit
    else if (name === 'q') this.quit();

    // Enter to start (or show menu if no prompt)
    else if (name === 'return') {
      if (!this.isRunning && this.manager.getRunConfig().prompt) {
        this.startLoop();
      } else if (!this.manager.getRunConfig().prompt) {
        this.inputMode = 'startup-menu';
        this.menuSelectedIndex = 0;
      }
    }

    // S to start (alternative)
    else if (name === 's') {
      if (!this.isRunning && this.manager.getRunConfig().prompt) {
        this.startLoop();
      } else if (!this.manager.getRunConfig().prompt) {
        this.inputMode = 'startup-menu';
        this.menuSelectedIndex = 0;
      }
    }

    // X to stop
    else if (name === 'x') this.stopLoop();

    // N for new prompt
    else if (name === 'n') {
      if (!this.isRunning) {
        this.inputMode = 'startup-menu';
        this.menuSelectedIndex = 0;
      }
    }

    // R to reload file
    else if (name === 'r') {
      const currentFile = this.manager.getRunConfig().promptFile;
      if (currentFile && !this.isRunning) {
        const content = this.loadPromptFromFile(currentFile);
        if (content) {
          this.manager.updateRunConfig({ prompt: content });
          this.manager.addLog('info', `${t('reloaded')}: ${currentFile}`, 'system');
        }
      }
    }
  }

  private selectFile(index: number): void {
    if (index >= 0 && index < this.specFiles.length) {
      const file = this.specFiles[index];
      const content = this.loadPromptFromFile(file.path);
      if (content) {
        this.manager.updateRunConfig({ prompt: content, promptFile: file.name });
        this.inputMode = 'normal';
        this.manager.addLog('info', `Loaded: ${file.name}`, 'system');
      }
    }
  }

  private enterPromptInputMode(): void {
    // Exit raw mode for text input
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(false);
    }

    // Create readline interface
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });

    // Clear screen and show prompt
    process.stdout.write('\x1b[2J\x1b[H');
    console.log('\x1b[38;2;0;191;255m\x1b[1m🐽 Ralph Dashboard - Enter Prompt\x1b[0m\n');
    console.log('Enter your prompt (press Enter twice to finish, Ctrl+C to cancel):\n');
    console.log('\x1b[38;2;136;136;136m────────────────────────────────────────────────────────────────────\x1b[0m\n');

    let lines: string[] = [];
    let emptyLineCount = 0;

    this.rl.on('line', (line: string) => {
      if (line === '') {
        emptyLineCount++;
        if (emptyLineCount >= 2) {
          this.finishPromptInput(lines.join('\n'));
          return;
        }
      } else {
        emptyLineCount = 0;
      }
      lines.push(line);
    });

    this.rl.on('close', () => {
      if (lines.length > 0) {
        this.finishPromptInput(lines.join('\n'));
      } else {
        this.cancelPromptInput();
      }
    });
  }

  private finishPromptInput(prompt: string): void {
    if (this.rl) {
      this.rl.close();
      this.rl = null;
    }

    // Re-setup keyboard input (raw mode + keypress events)
    this.setupKeyboardInput();

    if (prompt.trim()) {
      this.manager.updateRunConfig({ prompt: prompt.trim() });
      this.manager.addLog('info', 'Prompt entered manually', 'system');
    }

    this.inputMode = 'normal';
    this.render();
  }

  private cancelPromptInput(): void {
    if (this.rl) {
      this.rl.close();
      this.rl = null;
    }

    // Re-setup keyboard input (raw mode + keypress events)
    this.setupKeyboardInput();

    this.inputMode = 'startup-menu';
    this.render();
  }

  private render(): void {
    // Skip render in prompt-input mode (readline handles it)
    if (this.inputMode === 'prompt-input') return;

    let output: string;

    switch (this.inputMode) {
      case 'startup-menu':
        output = renderStartupMenu(this.specFiles, this.menuSelectedIndex);
        break;
      case 'file-select':
        output = renderFileSelect(this.specFiles, this.selectedFileIndex);
        break;
      default:
        output = renderSimpleUI(this.manager.getState());
        break;
    }

    process.stdout.write(output);
  }

  private async startLoop(): Promise<void> {
    if (this.isRunning) return;

    const config = this.manager.getRunConfig();
    if (!config.prompt) {
      this.manager.addLog('error', 'No prompt provided', 'ralph');
      return;
    }

    this.isRunning = true;
    this.startTime = Date.now();
    this.manager.startLoop();
    this.logger.logLoopStart(config);

    this.manager.addLog('info', `Starting loop with agent: ${config.agent}`, 'ralph');

    await this.runIterationLoop(config);
  }

  private async runIterationLoop(config: RunConfig): Promise<void> {
    let iteration = 1;
    let completionDetected = false;

    while (this.isRunning) {
      if (config.maxIterations > 0 && iteration > config.maxIterations) {
        this.manager.addLog('info', `Max iterations (${config.maxIterations}) reached`, 'ralph');
        break;
      }

      this.manager.updateLoopState({ iteration });
      this.manager.addLog('info', `Starting iteration ${iteration}`, 'ralph');

      const iterationStart = Date.now();
      const result = await this.runIteration(config, iteration);

      const iterationHistory: IterationHistory = {
        iteration,
        startedAt: new Date(iterationStart).toISOString(),
        endedAt: new Date().toISOString(),
        durationMs: Date.now() - iterationStart,
        toolsUsed: Object.fromEntries(this.manager.getState().toolCounts),
        filesModified: [...this.manager.getState().filesModified],
        exitCode: result.exitCode,
        completionDetected: result.completionDetected,
        errors: [...this.manager.getState().errors],
      };

      this.logger.logIteration(iteration, iterationHistory);

      if (result.completionDetected) {
        completionDetected = true;
        if (iteration >= config.minIterations) {
          this.manager.addLog('info', 'Completion detected! Loop finished.', 'ralph');
          break;
        }
      }

      iteration++;
      this.manager.incrementIteration();
    }

    this.isRunning = false;

    if (completionDetected) {
      this.manager.completeLoop();
    } else {
      this.manager.stopLoop();
    }

    this.logger.logLoopEnd(
      completionDetected ? 'completed' : 'stopped',
      iteration,
      this.manager.getLoopState().elapsedMs
    );
  }

  private async runIteration(config: RunConfig, iteration: number): Promise<{ exitCode: number; completionDetected: boolean }> {
    const args = this.buildAgentArgs(config);
    const cmd = this.getAgentCommand(config.agent);
    const fullCommand = `${cmd} ${args.map(a => a.includes(' ') ? `"${a}"` : a).join(' ')}`;

    this.manager.addLog('debug', `Running: ${fullCommand}`, 'ralph');

    // Create temp file for capturing output
    const tempFile = `/tmp/ralph-output-${Date.now()}.txt`;

    // Use 'script' command to capture TTY output
    // script -q -c "command" output.txt runs command in a PTY and saves output
    const proc = Bun.spawn(['script', '-q', '-c', fullCommand, tempFile], {
      cwd: process.cwd(),
      env: { ...process.env, FORCE_COLOR: '1', TERM: 'xterm-256color' },
      stdin: 'pipe',
      stdout: 'pipe',
      stderr: 'pipe',
    });

    this.manager.updateLoopState({ currentProc: proc });

    let completionDetected = false;

    // Read stdout in real-time and process it
    const readOutput = async () => {
      const reader = proc.stdout?.getReader();
      if (!reader) return;
      const decoder = new TextDecoder();
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          this.processOutput(text, config);
          if (text.includes(config.completionPromise)) {
            completionDetected = true;
          }
        }
      } catch (e) {
        // Stream closed
      }
    };

    // Read stderr
    const readStderr = async () => {
      const reader = proc.stderr?.getReader();
      if (!reader) return;
      const decoder = new TextDecoder();
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          // Log stderr but don't treat as errors (script command outputs some info to stderr)
          if (text.trim()) {
            this.manager.addLog('debug', text.trim(), 'agent');
          }
        }
      } catch (e) {
        // Stream closed
      }
    };

    await Promise.all([readOutput(), readStderr()]);

    const exitCode = await proc.exited;

    // Also read the captured file for any missed output
    try {
      const capturedOutput = await Bun.file(tempFile).text();
      if (capturedOutput) {
        // Process any output we might have missed
        this.processOutput(capturedOutput, config);
        if (capturedOutput.includes(config.completionPromise)) {
          completionDetected = true;
        }
      }
      // Clean up temp file
      await Bun.write(tempFile, '');
      const fs = await import('fs');
      fs.unlinkSync(tempFile);
    } catch (e) {
      // File might not exist or be readable
    }

    return { exitCode, completionDetected };
  }

  private processOutput(text: string, config: RunConfig): void {
    const lines = text.split('\n');
    for (const line of lines) {
      if (!line.trim()) continue;
      this.manager.addOutput(line);

      // Strip ANSI codes for pattern matching
      const stripped = line.replace(/\x1b\[[0-9;]*m/g, '');

      // opencode format: "|  Read", "|  Write", "|  Bash", "|  Todo", "|  webfetch", etc.
      // claude-code format: "⏺ Read", "⏺ Write", etc.
      // Note: opencode uses lowercase tool names sometimes (webfetch, todo)
      const toolMatch = stripped.match(/[|⏺]\s{1,2}(Read|Write|Edit|Bash|Glob|Grep|Task|WebFetch|webfetch|MultiEdit|Todo|todo|CodeSearch|codesearch|Question|question|LSP|lsp)/i);
      if (toolMatch) {
        // Normalize tool name to title case
        const toolName = toolMatch[1].charAt(0).toUpperCase() + toolMatch[1].slice(1).toLowerCase();
        this.manager.addTool(toolName);
        // Also add to logs
        this.manager.addLog('info', `Tool: ${toolName} - ${stripped.substring(0, 80)}`, 'agent');
      }

      // File detection - various formats
      // opencode: "|  Write  path/to/file" or "|  Edit  path/to/file"
      // The file path comes after the tool name, may have whitespace
      const fileWriteMatch = stripped.match(/[|⏺]\s{1,2}(?:Write|Edit|MultiEdit)\s+(\S+)/i);
      if (fileWriteMatch) {
        const filePath = fileWriteMatch[1];
        this.manager.addFileModified(filePath);
        this.manager.addLog('info', `File modified: ${filePath}`, 'agent');
      }

      // Detect errors in output
      if (stripped.toLowerCase().includes('error:') || stripped.toLowerCase().includes('failed:')) {
        this.manager.addLog('error', stripped.substring(0, 200), 'agent');
        this.manager.addError(stripped.substring(0, 200));
      }

      // Log important output lines (not just tool calls)
      if (stripped.startsWith('│') || stripped.startsWith('◇') || stripped.includes('Permission')) {
        this.manager.addLog('info', stripped.substring(0, 100), 'agent');
      }
    }
  }

  private getAgentCommand(agent: string): string {
    switch (agent) {
      case 'claude-code': return 'claude';
      case 'codex': return 'codex';
      default: return 'opencode';
    }
  }

  private buildAgentArgs(config: RunConfig): string[] {
    const args: string[] = [];

    switch (config.agent) {
      case 'opencode':
        // opencode run [-m model] "prompt"
        args.push('run');
        if (config.model) {
          args.push('-m', config.model);
        }
        args.push(config.prompt);
        break;

      case 'claude-code':
        // claude -p "prompt" [--model model] [--dangerously-skip-permissions]
        args.push('-p', config.prompt);
        if (config.model) {
          args.push('--model', config.model);
        }
        if (config.allowAllPermissions) {
          args.push('--dangerously-skip-permissions');
        }
        break;

      case 'codex':
        // codex exec [--model model] [--full-auto] "prompt"
        args.push('exec');
        if (config.model) {
          args.push('--model', config.model);
        }
        if (config.allowAllPermissions) {
          args.push('--full-auto');
        }
        args.push(config.prompt);
        break;
    }

    return args;
  }

  private stopLoop(): void {
    if (!this.isRunning) return;
    this.isRunning = false;
    this.manager.stopLoop();
    this.manager.addLog('info', 'Loop stopped by user', 'ralph');
  }

  private quit(): void {
    this.stopLoop();
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }
    cleanupSimpleUI();
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(false);
    }
    process.exit(0);
  }
}

// Factory function
export function createRalphDashboard(options: DashboardOptions = {}): RalphDashboard {
  return new RalphDashboard(options);
}

// Re-export types
export * from './types';
export { DashboardStateManager } from './state-manager';
export { LogRecorder } from './logger';
