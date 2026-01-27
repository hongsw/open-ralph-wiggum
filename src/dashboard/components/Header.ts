/**
 * Ralph Dashboard - Header Component
 */

import { Box, Text } from '@opentui/core';
import { DashboardState } from '../types';
import { COLORS, getStatusColor } from '../utils/colors';
import { formatDuration, getStatusIcon, formatIterationInfo } from '../utils/formatters';

export function renderHeader(state: DashboardState): any {
  const { loopState, runConfig } = state;
  const statusColor = getStatusColor(loopState.status);
  const statusIcon = getStatusIcon(loopState.status);

  return Box(
    {
      borderStyle: 'rounded',
      borderColor: COLORS.primary,
      padding: 1,
      flexDirection: 'column',
    },

    // Title row
    Box(
      { flexDirection: 'row', justifyContent: 'space-between' },
      Text({ content: '🐽 Ralph Dashboard', fg: COLORS.primary, bold: true }),
      Text({
        content: `${statusIcon} ${loopState.status.toUpperCase()}`,
        fg: statusColor,
      }),
    ),

    // Info row
    Box(
      { flexDirection: 'row', gap: 3, marginTop: 1 },
      Text({
        content: `Iteration: ${formatIterationInfo(loopState.iteration, runConfig.maxIterations)}`,
        fg: COLORS.white,
      }),
      Text({
        content: `Elapsed: ${formatDuration(loopState.elapsedMs)}`,
        fg: COLORS.cyan,
      }),
      Text({
        content: `Agent: ${runConfig.agent}`,
        fg: COLORS.magenta,
      }),
      runConfig.model
        ? Text({ content: `Model: ${runConfig.model}`, fg: COLORS.muted })
        : null,
    ),
  );
}
