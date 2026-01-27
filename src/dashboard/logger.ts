/**
 * Ralph Dashboard - Log File Recording System
 * Plain text format for human readability
 */

import { existsSync, mkdirSync, appendFileSync, readdirSync, statSync, unlinkSync } from 'fs';
import { join } from 'path';
import { LogLevel, IterationHistory } from './types';

export interface LogRecorderConfig {
  logDirectory: string;
  maxLogFiles: number;
  maxLogSizeKB: number;
  sessionId: string;
}

export class LogRecorder {
  private config: LogRecorderConfig;
  private currentLogFile: string;
  private currentLogSize: number = 0;

  constructor(config: Partial<LogRecorderConfig> = {}) {
    this.config = {
      logDirectory: join(process.cwd(), '.ralph', 'logs'),
      maxLogFiles: 10,
      maxLogSizeKB: 5120, // 5MB
      sessionId: this.generateSessionId(),
      ...config,
    };

    this.ensureLogDirectory();
    this.rotateLogsIfNeeded();
    this.currentLogFile = this.createNewLogFile();
  }

  private generateSessionId(): string {
    const now = new Date();
    return now.toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19);
  }

  private ensureLogDirectory(): void {
    if (!existsSync(this.config.logDirectory)) {
      mkdirSync(this.config.logDirectory, { recursive: true });
    }
  }

  private createNewLogFile(): string {
    const filename = `ralph-${this.config.sessionId}.log`;
    const filepath = join(this.config.logDirectory, filename);

    // Write header
    const header = [
      '═'.repeat(70),
      '',
      '  Ralph Wiggum Dashboard - Session Log',
      '',
      `  Session ID:        ${this.config.sessionId}`,
      `  Started:           ${new Date().toLocaleString()}`,
      `  Working Directory: ${process.cwd()}`,
      '',
      '═'.repeat(70),
      '',
      '',
    ].join('\n');

    appendFileSync(filepath, header);
    this.currentLogSize = header.length;

    return filepath;
  }

  log(level: LogLevel, message: string, metadata?: Record<string, any>): void {
    const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });
    const levelStr = this.formatLevel(level);

    let logLine = `[${timestamp}] ${levelStr} ${message}`;

    if (metadata && Object.keys(metadata).length > 0) {
      const metaStr = Object.entries(metadata)
        .map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`)
        .join(' ');
      logLine += ` | ${metaStr}`;
    }

    logLine += '\n';

    // Check if rotation needed
    if (this.currentLogSize + logLine.length > this.config.maxLogSizeKB * 1024) {
      this.rotateCurrentLog();
    }

    appendFileSync(this.currentLogFile, logLine);
    this.currentLogSize += logLine.length;
  }

  private formatLevel(level: LogLevel): string {
    const icons: Record<LogLevel, string> = {
      debug: '[DEBUG]',
      info: '[INFO] ',
      warn: '[WARN] ',
      error: '[ERROR]',
    };
    return icons[level] || '[????] ';
  }

  logIteration(iteration: number, data: IterationHistory): void {
    const lines = [
      '',
      `┌${'─'.repeat(68)}┐`,
      `│ Iteration ${String(iteration).padEnd(56)}│`,
      `├${'─'.repeat(68)}┤`,
      `│ Started:    ${data.startedAt.padEnd(54)}│`,
      `│ Ended:      ${data.endedAt.padEnd(54)}│`,
      `│ Duration:   ${this.formatDuration(data.durationMs).padEnd(54)}│`,
      `│ Exit Code:  ${String(data.exitCode).padEnd(54)}│`,
      `│ Completion: ${(data.completionDetected ? 'DETECTED' : 'not detected').padEnd(54)}│`,
      `├${'─'.repeat(68)}┤`,
      `│ Tools: ${this.formatTools(data.toolsUsed).padEnd(59)}│`,
      `│ Files: ${(data.filesModified.slice(0, 3).join(', ') || 'none').padEnd(59)}│`,
    ];

    if (data.errors.length > 0) {
      lines.push(`├${'─'.repeat(68)}┤`);
      lines.push(`│ Errors: (${data.errors.length} total)`.padEnd(70) + '│');
      for (const error of data.errors.slice(0, 10)) {
        // Wrap long errors to multiple lines
        const maxLen = 64;
        if (error.length <= maxLen) {
          lines.push(`│   ${error.padEnd(65)}│`);
        } else {
          // First line
          lines.push(`│   ${error.substring(0, maxLen)}│`);
          // Continuation lines
          let remaining = error.substring(maxLen);
          while (remaining.length > 0) {
            const chunk = remaining.substring(0, maxLen - 2);
            lines.push(`│     ${chunk.padEnd(63)}│`);
            remaining = remaining.substring(maxLen - 2);
          }
        }
      }
      if (data.errors.length > 10) {
        lines.push(`│   ... and ${data.errors.length - 10} more errors`.padEnd(70) + '│');
      }
    }

    lines.push(`└${'─'.repeat(68)}┘`);
    lines.push('');

    const content = lines.join('\n');
    appendFileSync(this.currentLogFile, content);
    this.currentLogSize += content.length;
  }

  logLoopStart(config: {
    agent: string;
    model: string;
    prompt: string;
    maxIterations: number;
  }): void {
    const lines = [
      '',
      '╔' + '═'.repeat(68) + '╗',
      '║' + ' Loop Started'.padEnd(68) + '║',
      '╠' + '═'.repeat(68) + '╣',
      `║ Agent:   ${config.agent.padEnd(58)}║`,
      `║ Model:   ${(config.model || 'default').padEnd(58)}║`,
      `║ Max:     ${(config.maxIterations > 0 ? String(config.maxIterations) : 'unlimited').padEnd(58)}║`,
      '╠' + '═'.repeat(68) + '╣',
      '║ Prompt:'.padEnd(69) + '║',
    ];

    // Split prompt into lines
    const promptLines = config.prompt.split('\n').slice(0, 5);
    for (const line of promptLines) {
      const truncated = line.length > 64 ? line.substring(0, 61) + '...' : line;
      lines.push(`║   ${truncated.padEnd(65)}║`);
    }
    if (config.prompt.split('\n').length > 5) {
      lines.push('║   ...'.padEnd(69) + '║');
    }

    lines.push('╚' + '═'.repeat(68) + '╝');
    lines.push('');

    const content = lines.join('\n');
    appendFileSync(this.currentLogFile, content);
    this.currentLogSize += content.length;
  }

  logLoopEnd(result: 'completed' | 'stopped' | 'error', totalIterations: number, totalDurationMs: number): void {
    const resultIcon = result === 'completed' ? '✓' : result === 'stopped' ? '⏹' : '✗';
    const lines = [
      '',
      '╔' + '═'.repeat(68) + '╗',
      `║ ${resultIcon} Loop ${result.charAt(0).toUpperCase() + result.slice(1)}`.padEnd(69) + '║',
      '╠' + '═'.repeat(68) + '╣',
      `║ Total Iterations: ${String(totalIterations).padEnd(49)}║`,
      `║ Total Duration:   ${this.formatDuration(totalDurationMs).padEnd(49)}║`,
      '╚' + '═'.repeat(68) + '╝',
      '',
      '',
    ];

    const content = lines.join('\n');
    appendFileSync(this.currentLogFile, content);
    this.currentLogSize += content.length;
  }

  private formatDuration(ms: number): string {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds}s`;
    }
    if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    }
    return `${seconds}s`;
  }

  private formatTools(tools: Record<string, number>): string {
    const entries = Object.entries(tools)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => `${name}:${count}`);

    if (entries.length === 0) return 'none';
    return entries.join(' ');
  }

  private rotateLogsIfNeeded(): void {
    if (!existsSync(this.config.logDirectory)) return;

    const files = readdirSync(this.config.logDirectory)
      .filter(f => f.startsWith('ralph-') && f.endsWith('.log'))
      .map(f => ({
        name: f,
        path: join(this.config.logDirectory, f),
        mtime: statSync(join(this.config.logDirectory, f)).mtime,
      }))
      .sort((a, b) => b.mtime.getTime() - a.mtime.getTime());

    // Remove old files beyond maxLogFiles
    while (files.length >= this.config.maxLogFiles) {
      const oldest = files.pop();
      if (oldest) {
        try {
          unlinkSync(oldest.path);
        } catch {}
      }
    }
  }

  private rotateCurrentLog(): void {
    // Close current log with footer
    const footer = [
      '',
      '─'.repeat(70),
      '  Log continued in next file...',
      '─'.repeat(70),
    ].join('\n');

    appendFileSync(this.currentLogFile, footer);

    // Create new log file
    this.config.sessionId = this.generateSessionId();
    this.rotateLogsIfNeeded();
    this.currentLogFile = this.createNewLogFile();
  }

  getLogFiles(): string[] {
    if (!existsSync(this.config.logDirectory)) return [];

    return readdirSync(this.config.logDirectory)
      .filter(f => f.startsWith('ralph-') && f.endsWith('.log'))
      .sort()
      .reverse()
      .map(f => join(this.config.logDirectory, f));
  }

  getCurrentLogPath(): string {
    return this.currentLogFile;
  }

  getSessionId(): string {
    return this.config.sessionId;
  }
}
