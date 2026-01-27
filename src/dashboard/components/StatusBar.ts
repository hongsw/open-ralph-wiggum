/**
 * Ralph Dashboard - Status Bar Component
 */

import { Box, Text } from '@opentui/core';
import { DashboardState, TabId } from '../types';
import { COLORS } from '../utils/colors';
import { getShortcutHint } from '../keybindings';

export function renderStatusBar(state: DashboardState): any {
  const { activeTab, ui } = state;
  const hint = getShortcutHint(activeTab);

  return Box(
    {
      borderStyle: 'single',
      borderColor: COLORS.borderMuted,
      padding: 1,
      flexDirection: 'row',
      justifyContent: 'space-between',
    },

    // Shortcut hints
    Text({ content: hint, fg: COLORS.muted }),

    // Notifications or status
    ui.notifications.length > 0
      ? Text({
          content: ui.notifications[0].message,
          fg: ui.notifications[0].type === 'error' ? COLORS.error :
              ui.notifications[0].type === 'warning' ? COLORS.warning :
              ui.notifications[0].type === 'success' ? COLORS.success :
              COLORS.info,
        })
      : Text({ content: 'Ctrl+Q: Quit | F1: Help', fg: COLORS.dim }),
  );
}
