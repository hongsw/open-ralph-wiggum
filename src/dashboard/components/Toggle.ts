/**
 * Ralph Dashboard - Toggle Component
 */

import { Box, Text } from '@opentui/core';
import { COLORS } from '../utils/colors';

export interface ToggleProps {
  label: string;
  value: boolean;
  disabled?: boolean;
  onChange?: (value: boolean) => void;
}

export function renderToggle(props: ToggleProps): any {
  const { label, value, disabled = false, onChange } = props;

  const handleClick = () => {
    if (!disabled && onChange) {
      onChange(!value);
    }
  };

  return Box(
    {
      flexDirection: 'row',
      gap: 1,
      opacity: disabled ? 0.5 : 1,
      onMouseDown: handleClick,
    },
    Text({
      content: value ? '[x]' : '[ ]',
      fg: value ? COLORS.success : COLORS.muted,
    }),
    Text({
      content: label,
      fg: COLORS.white,
    }),
  );
}

// Alternative style with switch-like appearance
export function renderSwitch(props: ToggleProps): any {
  const { label, value, disabled = false, onChange } = props;

  const handleClick = () => {
    if (!disabled && onChange) {
      onChange(!value);
    }
  };

  return Box(
    {
      flexDirection: 'row',
      gap: 2,
      alignItems: 'center',
      opacity: disabled ? 0.5 : 1,
      onMouseDown: handleClick,
    },
    Text({
      content: label,
      fg: COLORS.white,
    }),
    Box(
      {
        borderStyle: 'rounded',
        padding: 0,
        width: 6,
        backgroundColor: value ? COLORS.success : COLORS.dim,
      },
      Text({
        content: value ? ' ON ' : ' OFF',
        fg: COLORS.white,
        bold: true,
      }),
    ),
  );
}
