/**
 * Ralph Dashboard - Logs Tab
 */

import { Box, Text, Input, Select, ScrollBox } from '@opentui/core';
import { DashboardState, LogLevel, LogEntry } from '../types';
import { DashboardStateManager } from '../state-manager';
import { LogRecorder } from '../logger';
import { COLORS, getLogLevelColor } from '../utils/colors';
import { formatTimestamp, truncate, getLogLevelIcon } from '../utils/formatters';
import { renderButton } from '../components/Button';
import { renderToggle } from '../components/Toggle';

export function renderLogsTab(
  state: DashboardState,
  manager: DashboardStateManager,
  logger: LogRecorder
): any {
  const { logFilter, logSearch, autoScroll } = state;
  const filteredLogs = manager.getFilteredLogs();

  return Box(
    { flexDirection: 'column', width: '100%', height: '100%', gap: 1 },

    // Toolbar
    Box(
      {
        borderStyle: 'single',
        borderColor: COLORS.borderMuted,
        padding: 1,
        flexDirection: 'row',
        gap: 2,
        alignItems: 'center',
      },

      // Log Level Filter
      Box(
        { flexDirection: 'row', gap: 1, alignItems: 'center' },
        Text({ content: 'Filter:', fg: COLORS.muted }),
        Select({
          options: [
            { name: 'All', value: 'all' },
            { name: 'Debug', value: 'debug' },
            { name: 'Info', value: 'info' },
            { name: 'Warn', value: 'warn' },
            { name: 'Error', value: 'error' },
          ],
          selectedIndex: ['all', 'debug', 'info', 'warn', 'error'].indexOf(logFilter),
          onItemSelected: (opt: any) => manager.setLogFilter(opt.value),
        }),
      ),

      // Search
      Box(
        { flexGrow: 1, flexDirection: 'row', gap: 1, alignItems: 'center' },
        Text({ content: '🔍', fg: COLORS.muted }),
        Input({
          value: logSearch,
          placeholder: 'Search logs...',
          onInput: (v: string) => manager.setLogSearch(v),
        }),
      ),

      // Auto-scroll toggle
      renderToggle({
        label: 'Auto-scroll',
        value: autoScroll,
        onChange: () => manager.toggleAutoScroll(),
      }),

      // Save button
      renderButton({
        label: '💾 Save',
        color: COLORS.primary,
        onClick: () => {
          manager.addNotification({
            type: 'success',
            message: `Logs saved to: ${logger.getCurrentLogPath()}`,
            dismissable: true,
            timeout: 3000,
          });
        },
      }),
    ),

    // Log Count & File Info
    Box(
      {
        padding: 1,
        flexDirection: 'row',
        justifyContent: 'space-between',
      },
      Text({
        content: `${filteredLogs.length} entries${logSearch ? ' (filtered)' : ''}`,
        fg: COLORS.muted,
      }),
      Text({
        content: `📁 ${truncate(logger.getCurrentLogPath(), 50)}`,
        fg: COLORS.dim,
      }),
    ),

    // Log Viewer
    ScrollBox(
      {
        flexGrow: 1,
        borderStyle: 'single',
        borderColor: COLORS.borderMuted,
        padding: 1,
        stickyScroll: autoScroll,
        stickyStart: 'bottom',
      },
      filteredLogs.length > 0
        ? filteredLogs.slice(-200).map((entry, i) =>
            renderLogEntry(entry, i, logSearch)
          )
        : Box(
            { flexDirection: 'column', alignItems: 'center', padding: 2 },
            Text({ content: '📋 No logs yet', fg: COLORS.muted }),
            Text({ content: 'Logs will appear here when the loop runs', fg: COLORS.dim }),
          ),
    ),

    // Footer with stats
    Box(
      {
        borderStyle: 'single',
        borderColor: COLORS.borderMuted,
        padding: 1,
        flexDirection: 'row',
        gap: 4,
      },
      renderLogStats(state.logs),
    ),
  );
}

function renderLogEntry(entry: LogEntry, index: number, searchTerm: string): any {
  const levelColor = getLogLevelColor(entry.level);
  const levelIcon = getLogLevelIcon(entry.level);
  const timestamp = formatTimestamp(entry.timestamp);

  // Highlight search term if present
  let message = entry.message;
  if (searchTerm && message.toLowerCase().includes(searchTerm.toLowerCase())) {
    // Can't do actual highlighting in terminal easily, just show it
  }

  return Box(
    {
      flexDirection: 'row',
      gap: 1,
      key: `log-${index}`,
      marginBottom: 0,
    },
    Text({ content: timestamp, fg: COLORS.dim, width: 10 }),
    Text({ content: levelIcon, width: 2 }),
    Text({
      content: `[${entry.level.toUpperCase().padEnd(5)}]`,
      fg: levelColor,
      width: 8,
    }),
    entry.iteration
      ? Text({ content: `#${entry.iteration}`, fg: COLORS.cyan, width: 4 })
      : Text({ content: '    ', width: 4 }),
    Text({
      content: truncate(message, 70),
      fg: entry.level === 'error' ? COLORS.error : COLORS.white,
    }),
  );
}

function renderLogStats(logs: LogEntry[]): any {
  const counts = {
    debug: logs.filter(l => l.level === 'debug').length,
    info: logs.filter(l => l.level === 'info').length,
    warn: logs.filter(l => l.level === 'warn').length,
    error: logs.filter(l => l.level === 'error').length,
  };

  return Box(
    { flexDirection: 'row', gap: 3 },
    Text({ content: `Debug: ${counts.debug}`, fg: COLORS.dim }),
    Text({ content: `Info: ${counts.info}`, fg: COLORS.white }),
    Text({ content: `Warn: ${counts.warn}`, fg: COLORS.warning }),
    Text({ content: `Error: ${counts.error}`, fg: COLORS.error }),
  );
}
