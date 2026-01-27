/**
 * Ralph Dashboard - Button Component
 */

import { Box, Text } from '@opentui/core';
import { COLORS } from '../utils/colors';

export interface ButtonProps {
  label: string;
  color?: string;
  enabled?: boolean;
  onClick?: () => void;
  width?: number | string;
}

export function renderButton(props: ButtonProps): any {
  const {
    label,
    color = COLORS.primary,
    enabled = true,
    onClick,
    width,
  } = props;

  return Box(
    {
      borderStyle: 'rounded',
      padding: 1,
      backgroundColor: enabled ? color : COLORS.dim,
      opacity: enabled ? 1 : 0.5,
      width,
      alignItems: 'center',
      justifyContent: 'center',
      onMouseDown: enabled ? onClick : undefined,
    },
    Text({
      content: label,
      fg: COLORS.white,
      bold: true,
    }),
  );
}

// Convenience functions for common buttons
export function renderStartButton(enabled: boolean, onClick: () => void): any {
  return renderButton({
    label: enabled ? '▶ Start' : '⏳ Running...',
    color: COLORS.success,
    enabled,
    onClick,
  });
}

export function renderStopButton(enabled: boolean, onClick: () => void): any {
  return renderButton({
    label: '⏹ Stop',
    color: COLORS.error,
    enabled,
    onClick,
  });
}

export function renderResetButton(enabled: boolean, onClick: () => void): any {
  return renderButton({
    label: '↺ Reset',
    color: COLORS.warning,
    enabled,
    onClick,
  });
}
