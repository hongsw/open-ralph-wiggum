/**
 * Ralph Dashboard - Progress Bar Component
 */

import { Box, Text } from '@opentui/core';
import { COLORS } from '../utils/colors';

export interface ProgressBarProps {
  value: number;      // 0-100
  max?: number;       // Default 100
  width?: number;     // Character width
  showLabel?: boolean;
  label?: string;
  color?: string;
  backgroundColor?: string;
}

export function renderProgressBar(props: ProgressBarProps): any {
  const {
    value,
    max = 100,
    width = 30,
    showLabel = true,
    label,
    color = COLORS.success,
    backgroundColor = COLORS.dim,
  } = props;

  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  const filledWidth = Math.round((width * percentage) / 100);
  const emptyWidth = width - filledWidth;

  const filledBar = '█'.repeat(filledWidth);
  const emptyBar = '░'.repeat(emptyWidth);

  return Box(
    { flexDirection: 'row', gap: 2, alignItems: 'center' },

    // Label if provided
    label ? Text({ content: label, fg: COLORS.muted, width: 15 }) : null,

    // Progress bar
    Box(
      { flexDirection: 'row' },
      Text({ content: filledBar, fg: color }),
      Text({ content: emptyBar, fg: backgroundColor }),
    ),

    // Percentage label
    showLabel
      ? Text({
          content: `${Math.round(percentage)}%`,
          fg: COLORS.white,
          width: 5,
        })
      : null,
  );
}

// Task progress variant
export function renderTaskProgress(completed: number, total: number): any {
  if (total === 0) {
    return Text({ content: 'No tasks', fg: COLORS.muted });
  }

  const percentage = (completed / total) * 100;

  return Box(
    { flexDirection: 'column', gap: 1 },
    renderProgressBar({
      value: completed,
      max: total,
      width: 20,
      showLabel: false,
      color: completed === total ? COLORS.success : COLORS.primary,
    }),
    Text({
      content: `${completed}/${total} tasks complete`,
      fg: completed === total ? COLORS.success : COLORS.white,
    }),
  );
}

// Iteration progress variant
export function renderIterationProgress(current: number, max: number): any {
  if (max <= 0) {
    return Text({ content: `Iteration ${current} (unlimited)`, fg: COLORS.white });
  }

  return Box(
    { flexDirection: 'column', gap: 1 },
    renderProgressBar({
      value: current,
      max,
      width: 20,
      showLabel: true,
      color: current >= max ? COLORS.warning : COLORS.primary,
    }),
    Text({
      content: `Iteration ${current} of ${max}`,
      fg: COLORS.white,
    }),
  );
}
