/**
 * Ralph Dashboard - Formatting Utilities
 */

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatDurationLong(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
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

export function formatToolSummary(toolCounts: Map<string, number>, maxItems = 5): string {
  if (!toolCounts.size) return 'none';

  const entries = Array.from(toolCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxItems);

  const remaining = toolCounts.size - entries.length;
  const parts = entries.map(([name, count]) => `${name}:${count}`);

  if (remaining > 0) {
    parts.push(`+${remaining}`);
  }

  return parts.join(' ');
}

export function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.substring(0, maxLen - 3) + '...';
}

export function stripAnsi(input: string): string {
  return input.replace(/\x1B\[[0-9;]*m/g, '');
}

export function padRight(str: string, len: number): string {
  return str.length >= len ? str : str + ' '.repeat(len - str.length);
}

export function padLeft(str: string, len: number): string {
  return str.length >= len ? str : ' '.repeat(len - str.length) + str;
}

export function formatTimestamp(date: Date): string {
  return date.toLocaleTimeString('en-US', { hour12: false });
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatIterationInfo(current: number, max: number): string {
  if (max > 0) {
    return `${current} / ${max}`;
  }
  return `${current}`;
}

export function getStatusIcon(status: string): string {
  switch (status) {
    case 'running':
      return '🔄';
    case 'completed':
      return '✅';
    case 'stopped':
      return '⏹️';
    case 'error':
      return '❌';
    case 'paused':
      return '⏸️';
    case 'idle':
    default:
      return '⏸️';
  }
}

export function getTaskStatusIcon(status: string): string {
  switch (status) {
    case 'complete':
      return '✅';
    case 'in-progress':
      return '🔄';
    case 'todo':
    default:
      return '⏸️';
  }
}

export function getLogLevelIcon(level: string): string {
  switch (level) {
    case 'debug':
      return '🔍';
    case 'info':
      return 'ℹ️';
    case 'warn':
      return '⚠️';
    case 'error':
      return '❌';
    default:
      return '📝';
  }
}
