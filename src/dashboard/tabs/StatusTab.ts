/**
 * Ralph Dashboard - Status Tab
 */

import { Box, Text, ScrollBox } from '@opentui/core';
import { DashboardState } from '../types';
import { DashboardStateManager } from '../state-manager';
import { COLORS, getStatusColor } from '../utils/colors';
import {
  formatDuration,
  formatDurationLong,
  getStatusIcon,
  formatIterationInfo,
  truncate,
} from '../utils/formatters';
import { renderIterationProgress } from '../components/ProgressBar';

export function renderStatusTab(state: DashboardState, manager: DashboardStateManager): any {
  const { loopState, runConfig, history, filesModified, errors } = state;
  const statusColor = getStatusColor(loopState.status);

  return Box(
    { flexDirection: 'row', width: '100%', height: '100%', gap: 2 },

    // Left Panel - Current Status
    Box(
      { flexDirection: 'column', width: '50%', gap: 1 },

      // Loop Status Card
      Box(
        {
          borderStyle: 'rounded',
          borderColor: statusColor,
          padding: 1,
          flexDirection: 'column',
        },
        Text({ content: '🔄 Loop Status', fg: statusColor, bold: true }),

        Box(
          { flexDirection: 'column', gap: 1, marginTop: 1 },
          renderStatusRow('Status', `${getStatusIcon(loopState.status)} ${loopState.status.toUpperCase()}`, statusColor),
          renderStatusRow('Iteration', formatIterationInfo(loopState.iteration, runConfig.maxIterations)),
          renderStatusRow('Elapsed', formatDuration(loopState.elapsedMs), COLORS.cyan),
          renderStatusRow('Agent', runConfig.agent, COLORS.magenta),
          runConfig.model ? renderStatusRow('Model', runConfig.model, COLORS.muted) : null,
          renderStatusRow('Promise', runConfig.completionPromise, COLORS.warning),
        ),

        // Iteration Progress
        loopState.status === 'running' && runConfig.maxIterations > 0
          ? Box(
              { marginTop: 1 },
              renderIterationProgress(loopState.iteration, runConfig.maxIterations),
            )
          : null,
      ),

      // Struggle Indicators
      renderStruggleIndicators(history.struggleIndicators),

      // Files Modified
      Box(
        {
          borderStyle: 'single',
          borderColor: COLORS.borderMuted,
          padding: 1,
          flexDirection: 'column',
          flexGrow: 1,
        },
        Text({ content: '📁 Files Modified', fg: COLORS.cyan, bold: true }),
        ScrollBox(
          { flexGrow: 1, marginTop: 1 },
          filesModified.length > 0
            ? filesModified.map((file, i) =>
                Text({ content: `• ${truncate(file, 50)}`, fg: COLORS.white, key: `file-${i}` })
              )
            : Text({ content: 'No files modified yet', fg: COLORS.muted }),
        ),
      ),
    ),

    // Right Panel - History
    Box(
      { flexDirection: 'column', flexGrow: 1, gap: 1 },

      // History Header
      Box(
        {
          borderStyle: 'rounded',
          borderColor: COLORS.primary,
          padding: 1,
        },
        Box(
          { flexDirection: 'row', justifyContent: 'space-between' },
          Text({ content: '📊 Iteration History', fg: COLORS.primary, bold: true }),
          Text({
            content: `Total: ${formatDurationLong(history.totalDurationMs)}`,
            fg: COLORS.muted,
          }),
        ),
      ),

      // History List
      ScrollBox(
        {
          flexGrow: 1,
          borderStyle: 'single',
          borderColor: COLORS.borderMuted,
          padding: 1,
        },
        history.iterations.length > 0
          ? history.iterations.slice().reverse().map((iter, i) =>
              renderIterationRow(iter, i)
            )
          : Text({ content: 'No history yet', fg: COLORS.muted }),
      ),

      // Errors
      errors.length > 0
        ? Box(
            {
              borderStyle: 'single',
              borderColor: COLORS.error,
              padding: 1,
              maxHeight: 6,
            },
            Text({ content: '❌ Recent Errors', fg: COLORS.error, bold: true }),
            ...errors.slice(-3).map((err, i) =>
              Text({ content: truncate(err, 60), fg: COLORS.error, key: `err-${i}` })
            ),
          )
        : null,
    ),
  );
}

function renderStatusRow(label: string, value: string, valueColor: string = COLORS.white): any {
  return Box(
    { flexDirection: 'row' },
    Text({ content: `${label}:`.padEnd(12), fg: COLORS.muted }),
    Text({ content: value, fg: valueColor }),
  );
}

function renderStruggleIndicators(indicators: {
  repeatedErrors: Record<string, number>;
  noProgressIterations: number;
  shortIterations: number;
}): any {
  const hasIssues =
    indicators.noProgressIterations >= 3 ||
    indicators.shortIterations >= 3 ||
    Object.values(indicators.repeatedErrors).some(c => c >= 2);

  if (!hasIssues) return null;

  return Box(
    {
      borderStyle: 'single',
      borderColor: COLORS.warning,
      padding: 1,
      flexDirection: 'column',
    },
    Text({ content: '⚠️ Struggle Indicators', fg: COLORS.warning, bold: true }),

    indicators.noProgressIterations >= 3
      ? Text({
          content: `• No file changes in ${indicators.noProgressIterations} iterations`,
          fg: COLORS.warning,
        })
      : null,

    indicators.shortIterations >= 3
      ? Text({
          content: `• ${indicators.shortIterations} very short iterations (<30s)`,
          fg: COLORS.warning,
        })
      : null,

    ...Object.entries(indicators.repeatedErrors)
      .filter(([_, count]) => count >= 2)
      .slice(0, 2)
      .map(([error, count]) =>
        Text({
          content: `• Same error ${count}x: "${truncate(error, 40)}"`,
          fg: COLORS.warning,
        })
      ),

    Text({
      content: '💡 Tip: Add context with "C" key',
      fg: COLORS.muted,
      marginTop: 1,
    }),
  );
}

function renderIterationRow(iter: any, index: number): any {
  const statusIcon = iter.completionDetected ? '✅' : iter.exitCode !== 0 ? '❌' : '🔄';
  const tools = Object.entries(iter.toolsUsed)
    .sort((a: any, b: any) => b[1] - a[1])
    .slice(0, 3)
    .map(([k, v]) => `${k}:${v}`)
    .join(' ');

  return Box(
    {
      flexDirection: 'row',
      gap: 2,
      marginBottom: 1,
      key: `iter-${index}`,
    },
    Text({ content: statusIcon, width: 2 }),
    Text({ content: `#${iter.iteration}`, fg: COLORS.cyan, width: 4 }),
    Text({ content: formatDurationLong(iter.durationMs), fg: COLORS.muted, width: 10 }),
    Text({ content: tools || 'no tools', fg: COLORS.dim }),
  );
}
