/**
 * Simple Console-based Dashboard UI (no OpenTUI dependency)
 */

import { DashboardState, TabId } from './types';
import { COLORS } from './utils/colors';
import { t, getLanguage } from './i18n';

// Import SpecFile type
export interface SpecFile {
  name: string;
  path: string;
  preview: string;
}

// Menu item for startup menu
export interface MenuItem {
  id: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

// ANSI escape codes
const ESC = '\x1b';
const CURSOR_HOME = `${ESC}[H`;           // Move cursor to top-left
const CLEAR_LINE = `${ESC}[K`;            // Clear from cursor to end of line
const CLEAR_SCREEN = `${ESC}[2J${ESC}[H`; // Full clear (used only on init)
const HIDE_CURSOR = `${ESC}[?25l`;
const SHOW_CURSOR = `${ESC}[?25h`;
const ENTER_ALT_SCREEN = `${ESC}[?1049h`; // Enter alternate screen buffer
const EXIT_ALT_SCREEN = `${ESC}[?1049l`;  // Exit alternate screen buffer
const RESET = `${ESC}[0m`;
const BOLD = `${ESC}[1m`;

// Track if we've initialized the screen
let screenInitialized = false;

/**
 * Initialize the screen (enter alternate buffer, hide cursor)
 */
export function initScreen(): void {
  if (!screenInitialized) {
    process.stdout.write(ENTER_ALT_SCREEN + HIDE_CURSOR + CLEAR_SCREEN);
    screenInitialized = true;
  }
}

/**
 * Pause the screen (exit alternate buffer, show cursor) for agent execution
 */
export function pauseScreen(): void {
  if (screenInitialized) {
    process.stdout.write(EXIT_ALT_SCREEN + SHOW_CURSOR);
    screenInitialized = false;
  }
}

/**
 * Resume the screen (re-enter alternate buffer, hide cursor) after agent execution
 */
export function resumeScreen(): void {
  process.stdout.write(ENTER_ALT_SCREEN + HIDE_CURSOR + CLEAR_SCREEN);
  screenInitialized = true;
}

/**
 * Render lines to screen with cursor positioning (no full clear)
 */
function renderToScreen(lines: string[]): string {
  // Initialize screen if needed
  if (!screenInitialized) {
    initScreen();
  }

  // Move cursor to home, then output each line with clear-to-end
  const output: string[] = [CURSOR_HOME];

  for (const line of lines) {
    output.push(line + CLEAR_LINE + '\n');
  }

  // Clear remaining lines (in case previous content was longer)
  const termHeight = process.stdout.rows || 24;
  const remainingLines = Math.max(0, termHeight - lines.length - 1);
  for (let i = 0; i < remainingLines; i++) {
    output.push(CLEAR_LINE + '\n');
  }

  return output.join('');
}

function fg(color: string): string {
  // Convert hex to ANSI 256 color
  const hex = color.replace('#', '');
  const r = parseInt(hex.substr(0, 2), 16);
  const g = parseInt(hex.substr(2, 2), 16);
  const b = parseInt(hex.substr(4, 2), 16);
  return `${ESC}[38;2;${r};${g};${b}m`;
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.substring(0, maxLen - 3) + '...';
}

function formatToolSummary(toolCounts: Map<string, number>): string {
  if (toolCounts.size === 0) return 'none';
  const entries = Array.from(toolCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => `${name}:${count}`);
  return entries.join(' ');
}

function box(title: string, content: string[], width: number = 70): string[] {
  const lines: string[] = [];
  const border = '─'.repeat(width - 2);

  lines.push(`┌${border}┐`);
  if (title) {
    lines.push(`│ ${fg(COLORS.primary)}${BOLD}${title}${RESET}${' '.repeat(width - title.length - 4)}│`);
    lines.push(`├${border}┤`);
  }
  for (const line of content) {
    const stripped = line.replace(/\x1b\[[0-9;]*m/g, '');
    const padding = Math.max(0, width - stripped.length - 4);
    lines.push(`│ ${line}${' '.repeat(padding)} │`);
  }
  lines.push(`└${border}┘`);

  return lines;
}

function getStatusText(status: string): string {
  switch (status) {
    case 'idle': return t('statusIdle');
    case 'running': return t('statusRunning');
    case 'completed': return t('statusCompleted');
    case 'stopped': return t('statusStopped');
    case 'error': return t('statusError');
    default: return status.toUpperCase();
  }
}

export function renderSimpleUI(state: DashboardState): string {
  const lines: string[] = [];
  const width = process.stdout.columns || 80;
  const height = process.stdout.rows || 24;
  const { loopState, runConfig, activeTab, outputLines, logs, tasks, filesModified } = state;

  // Calculate available content height (total - header(4) - tabs(2) - footer(3) - padding(2))
  const contentHeight = Math.max(6, height - 11);

  // Header with translated status
  lines.push('');
  const isRunning = loopState.status === 'running';
  const statusColor = isRunning ? fg(COLORS.success) : fg(COLORS.muted);
  const runningIndicator = isRunning ? `${fg(COLORS.success)}⚡${RESET} ` : '';
  lines.push(`${runningIndicator}${fg(COLORS.primary)}${BOLD}${t('title')}${RESET}  ${fg(COLORS.muted)}│${RESET}  ` +
    `${t('status')}: ${statusColor}${BOLD}${getStatusText(loopState.status)}${RESET}  ` +
    `${t('iteration')}: ${loopState.iteration || '-'}  ` +
    `${t('elapsed')}: ${formatDuration(loopState.elapsedMs)}`);
  lines.push(`${fg(COLORS.muted)}${'─'.repeat(Math.min(width, 80))}${RESET}`);

  // Tab bar with arrow indicators
  const tabNames: [string, TabId][] = [
    [t('tabRun'), 'run'],
    [t('tabStatus'), 'status'],
    [t('tabTasks'), 'tasks'],
    [t('tabLogs'), 'logs'],
    [t('tabSettings'), 'settings']
  ];
  const tabLine = tabNames.map(([label, id], idx) => {
    const num = idx + 1;
    if (id === activeTab) {
      return `${fg(COLORS.primary)}${BOLD}▶ ${num}:${label}${RESET}`;
    }
    return `${fg(COLORS.muted)}  ${num}:${label}${RESET}`;
  }).join('  ');
  lines.push(tabLine);
  lines.push(`${fg(COLORS.muted)}${'─'.repeat(Math.min(width, 80))}${RESET}`);
  lines.push('');

  // Tab content
  switch (activeTab) {
    case 'run':
      // Compact prompt display - just 1 line
      const promptPreview = runConfig.prompt
        ? truncate(runConfig.prompt.split('\n')[0], 60)
        : t('noPrompt');
      const promptSource = runConfig.promptFile ? `(${runConfig.promptFile})` : '';
      lines.push(`${fg(COLORS.warning)}${BOLD}${t('prompt')}${RESET} ${promptSource} ${fg(COLORS.muted)}${promptPreview}${RESET}`);

      // Compact config display
      const modelDisplay = runConfig.model || t('default');
      const maxIter = runConfig.maxIterations || '∞';
      lines.push(`${t('agent')}: ${fg(COLORS.cyan)}${runConfig.agent}${RESET}  ${t('model')}: ${fg(COLORS.cyan)}${modelDisplay}${RESET}  ${t('iterations')}: ${runConfig.minIterations}-${maxIter}`);
      lines.push('');

      // Output section - maximize available space
      lines.push(`${fg(COLORS.cyan)}${BOLD}${t('output')}${RESET}`);
      const outputDisplayCount = Math.max(5, contentHeight - 4); // More space for output
      const displayWidth = Math.max(60, width - 2); // Use more width
      for (const line of outputLines.slice(-outputDisplayCount)) {
        // Don't truncate tool output lines (| Write, etc.)
        const stripped = line.replace(/\x1b\[[0-9;]*m/g, '');
        if (stripped.match(/^[|⏺]\s/)) {
          // Tool output - show full line
          lines.push(line.length > displayWidth ? line.substring(0, displayWidth) : line);
        } else {
          // Regular output - may truncate
          lines.push(truncate(line, displayWidth));
        }
      }
      break;

    case 'status':
      lines.push(`${fg(COLORS.success)}${BOLD}${t('loopStatus')}${RESET}`);
      lines.push(`${t('status')}: ${getStatusText(loopState.status)}  ${t('iteration')}: ${loopState.iteration}  ${t('elapsed')}: ${formatDuration(loopState.elapsedMs)}`);
      lines.push('');
      lines.push(`${fg(COLORS.cyan)}${BOLD}${t('filesModified')} (${filesModified.length})${RESET}`);
      const filesDisplayCount = Math.max(3, contentHeight - 4);
      for (const f of filesModified.slice(-filesDisplayCount)) {
        lines.push(`  • ${truncate(f, width - 6)}`);
      }
      break;

    case 'tasks':
      lines.push(`${fg(COLORS.warning)}${BOLD}${t('tasks')}${RESET}`);
      if (tasks.length === 0) {
        lines.push(`${fg(COLORS.muted)}${t('noTasks')}${RESET}`);
      } else {
        const completed = tasks.filter(t => t.status === 'complete').length;
        lines.push(`${completed}/${tasks.length} ${t('completed')}`);
        const tasksDisplayCount = Math.max(5, contentHeight - 2);
        for (const task of tasks.slice(0, tasksDisplayCount)) {
          const icon = task.status === 'complete' ? '✓' : task.status === 'in-progress' ? '▶' : '○';
          const color = task.status === 'complete' ? COLORS.success : task.status === 'in-progress' ? COLORS.warning : COLORS.white;
          lines.push(`${fg(color)}${icon} ${truncate(task.text, width - 6)}${RESET}`);
        }
      }
      break;

    case 'logs':
      lines.push(`${fg(COLORS.cyan)}${BOLD}${t('logs')} (${logs.length} ${t('entries')})${RESET}`);
      const logDisplayCount = contentHeight - 1; // -1 for header
      const maxMsgLen = Math.max(40, width - 12); // [LEVEL] + padding
      for (const entry of logs.slice(-logDisplayCount)) {
        const levelColor = entry.level === 'error' ? COLORS.error :
                          entry.level === 'warn' ? COLORS.warning :
                          entry.level === 'debug' ? COLORS.dim : COLORS.white;
        // Show full message, wrap if needed
        const msg = entry.message;
        if (msg.length <= maxMsgLen) {
          lines.push(`${fg(levelColor)}[${entry.level.toUpperCase().padEnd(5)}] ${msg}${RESET}`);
        } else {
          // First line with level
          lines.push(`${fg(levelColor)}[${entry.level.toUpperCase().padEnd(5)}] ${msg.substring(0, maxMsgLen)}${RESET}`);
          // Continuation lines (indented)
          let remaining = msg.substring(maxMsgLen);
          while (remaining.length > 0 && lines.length < height - 5) {
            const chunk = remaining.substring(0, maxMsgLen - 2);
            lines.push(`${fg(levelColor)}         ${chunk}${RESET}`);
            remaining = remaining.substring(maxMsgLen - 2);
          }
          if (remaining.length > 0) {
            lines.push(`${fg(COLORS.dim)}         ... (${remaining.length} more chars)${RESET}`);
          }
        }
      }
      break;

    case 'settings':
      lines.push(`${fg(COLORS.primary)}${BOLD}${t('settings')}${RESET}`);
      lines.push('');
      lines.push(`  ${fg(COLORS.cyan)}${t('defaultAgent')}:${RESET} ${state.settings.defaultAgent}`);
      lines.push(`  ${fg(COLORS.cyan)}${t('defaultModel')}:${RESET} ${state.settings.defaultModel || t('none')}`);
      lines.push(`  ${fg(COLORS.cyan)}${t('minIterations')}:${RESET} ${state.settings.defaultMinIterations}`);
      lines.push(`  ${fg(COLORS.cyan)}${t('maxIterations')}:${RESET} ${state.settings.defaultMaxIterations || t('unlimited')}`);
      lines.push(`  ${fg(COLORS.cyan)}${t('logDirectory')}:${RESET} ${state.settings.logDirectory}`);
      lines.push('');
      lines.push(`${fg(COLORS.muted)}${t('editSettings')}${RESET}`);
      break;
  }

  // Footer with arrow key hints
  lines.push('');
  lines.push(`${fg(COLORS.muted)}${'─'.repeat(Math.min(width, 80))}${RESET}`);
  const shortcuts = runConfig.prompt
    ? `${t('shortcutTabs')} | ${t('shortcutStart')} | ${t('shortcutStop')} | ${t('shortcutNew')} | ${t('shortcutReload')} | ${t('shortcutQuit')}`
    : `${t('shortcutTabs')} | ${t('shortcutMenu')} | ${t('shortcutNew')} | ${t('shortcutQuit')}`;
  lines.push(`${fg(COLORS.muted)}${shortcuts} | ${t('tools')}: ${formatToolSummary(state.toolCounts)} | ${t('files')}: ${filesModified.length}${RESET}`);

  return renderToScreen(lines);
}

/**
 * Render startup menu for selecting prompt source
 * @param specFiles - Available spec files
 * @param selectedIndex - Currently selected menu item (0=file, 1=prompt, 2=quit)
 */
export function renderStartupMenu(specFiles: SpecFile[], selectedIndex: number = 0): string {
  const lines: string[] = [];
  const width = process.stdout.columns || 80;

  lines.push('');
  lines.push(`${fg(COLORS.primary)}${BOLD}${t('title')}${RESET}`);
  lines.push(`${fg(COLORS.muted)}${'─'.repeat(Math.min(width, 70))}${RESET}`);
  lines.push('');
  lines.push(`${fg(COLORS.warning)}${BOLD}${t('selectPromptSource')}${RESET}`);
  lines.push('');

  // Menu items with arrow selection
  const hasFiles = specFiles.length > 0;

  // File option (index 0)
  const filePrefix = selectedIndex === 0 ? `${fg(COLORS.success)}▶` : `${fg(COLORS.muted)} `;
  if (hasFiles) {
    lines.push(`${filePrefix} [F]${RESET} ${t('loadFromFile')}  ${fg(COLORS.muted)}(${specFiles.length} ${t('filesFound')})${RESET}`);
    for (const file of specFiles.slice(0, 3)) {
      lines.push(`      ${fg(COLORS.muted)}• ${file.name}${RESET}`);
    }
    if (specFiles.length > 3) {
      lines.push(`      ${fg(COLORS.dim)}  ... +${specFiles.length - 3}${RESET}`);
    }
  } else {
    lines.push(`${filePrefix} [F]${RESET} ${fg(COLORS.dim)}${t('loadFromFile')}  (${t('noFilesFound')})${RESET}`);
  }

  lines.push('');

  // Manual prompt option (index 1)
  const promptPrefix = selectedIndex === 1 ? `${fg(COLORS.success)}▶` : `${fg(COLORS.muted)} `;
  lines.push(`${promptPrefix} [P]${RESET} ${t('enterPromptManually')}`);
  lines.push('');

  // Quit option (index 2)
  const quitPrefix = selectedIndex === 2 ? `${fg(COLORS.success)}▶` : `${fg(COLORS.muted)} `;
  lines.push(`${quitPrefix} [Q]${RESET} ${t('quit')}`);

  // Footer hints
  lines.push('');
  lines.push(`${fg(COLORS.muted)}${'─'.repeat(Math.min(width, 70))}${RESET}`);
  lines.push(`${fg(COLORS.dim)}${t('specFilesHint')}${RESET}`);
  lines.push(`${fg(COLORS.dim)}${t('cliHint')}${RESET}`);
  lines.push('');
  lines.push(`${fg(COLORS.muted)}${t('shortcutNavigate')} | ${t('shortcutSelect')} | ${t('shortcutQuit')}${RESET}`);

  return renderToScreen(lines);
}

/**
 * Render file selection screen
 */
export function renderFileSelect(specFiles: SpecFile[], selectedIndex: number): string {
  const lines: string[] = [];
  const width = process.stdout.columns || 80;

  lines.push('');
  lines.push(`${fg(COLORS.primary)}${BOLD}${t('title')}${RESET}  ${fg(COLORS.muted)}│${RESET}  ${fg(COLORS.cyan)}${t('selectFile')}${RESET}`);
  lines.push(`${fg(COLORS.muted)}${'─'.repeat(Math.min(width, 70))}${RESET}`);
  lines.push('');
  lines.push(`${fg(COLORS.warning)}${BOLD}${t('availableSpecFiles')}${RESET}`);
  lines.push('');

  for (let i = 0; i < specFiles.length; i++) {
    const file = specFiles[i];
    const isSelected = i === selectedIndex;
    const num = i + 1;
    const prefix = isSelected ? `${fg(COLORS.success)}▶ [${num}]${RESET}` : `  ${fg(COLORS.muted)}[${num}]${RESET}`;
    const nameColor = isSelected ? fg(COLORS.white) : fg(COLORS.muted);

    lines.push(`${prefix} ${nameColor}${file.name}${RESET}`);
    lines.push(`       ${fg(COLORS.dim)}${truncate(file.preview, 55)}${RESET}`);
    lines.push('');
  }

  // Footer
  lines.push(`${fg(COLORS.muted)}${'─'.repeat(Math.min(width, 70))}${RESET}`);
  lines.push(`${fg(COLORS.muted)}${t('fileSelectHelp')}${RESET}`);

  return renderToScreen(lines);
}

/**
 * Render prompt input screen (basic - actual input handled by readline)
 */
export function renderPromptInput(): string {
  const lines: string[] = [];

  lines.push('');
  lines.push(`${fg(COLORS.primary)}${BOLD}🐽 Ralph Dashboard - Enter Prompt${RESET}`);
  lines.push('');
  lines.push('Enter your prompt (press Enter twice to finish, Ctrl+C to cancel):');
  lines.push('');
  lines.push(`${fg(COLORS.muted)}${'─'.repeat(70)}${RESET}`);
  lines.push('');

  return CLEAR_SCREEN + lines.join('\n');
}

export function cleanupSimpleUI(): void {
  if (screenInitialized) {
    // Exit alternate screen buffer and show cursor
    process.stdout.write(EXIT_ALT_SCREEN + SHOW_CURSOR);
    screenInitialized = false;
  } else {
    process.stdout.write(SHOW_CURSOR + CLEAR_SCREEN);
  }
}
