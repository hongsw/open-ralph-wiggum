/**
 * Ralph Dashboard - Settings Tab
 */

import { Box, Text, Input, Select, ScrollBox } from '@opentui/core';
import { DashboardState, AgentType } from '../types';
import { DashboardStateManager } from '../state-manager';
import { COLORS } from '../utils/colors';
import { renderButton } from '../components/Button';
import { renderToggle } from '../components/Toggle';

export function renderSettingsTab(state: DashboardState, manager: DashboardStateManager): any {
  const { settings, runConfig } = state;

  return Box(
    { flexDirection: 'column', width: '100%', height: '100%', gap: 1 },

    // Header
    Box(
      {
        borderStyle: 'rounded',
        borderColor: COLORS.primary,
        padding: 1,
      },
      Text({ content: '⚙️ Settings', fg: COLORS.primary, bold: true }),
    ),

    // Settings Panels
    ScrollBox(
      { flexGrow: 1, padding: 1 },

      // Default Agent Settings
      Box(
        {
          borderStyle: 'single',
          borderColor: COLORS.borderMuted,
          padding: 1,
          marginBottom: 1,
          flexDirection: 'column',
        },
        Text({ content: '🤖 Default Agent Settings', fg: COLORS.cyan, bold: true }),

        Box(
          { flexDirection: 'row', gap: 2, marginTop: 1 },

          // Default Agent
          Box(
            { flexGrow: 1, flexDirection: 'column' },
            Text({ content: 'Default Agent', fg: COLORS.muted }),
            Select({
              options: [
                { name: 'OpenCode', description: 'Local models support', value: 'opencode' },
                { name: 'Claude Code', description: 'Anthropic CLI', value: 'claude-code' },
                { name: 'Codex', description: 'OpenAI CLI', value: 'codex' },
              ],
              selectedIndex: ['opencode', 'claude-code', 'codex'].indexOf(settings.defaultAgent),
              onItemSelected: (opt: any) =>
                manager.updateSettings({ defaultAgent: opt.value as AgentType }),
            }),
          ),

          // Default Model
          Box(
            { flexGrow: 1, flexDirection: 'column' },
            Text({ content: 'Default Model', fg: COLORS.muted }),
            Input({
              value: settings.defaultModel,
              placeholder: 'e.g., llamacpp/GLM-4.7-Flash',
              onInput: (v: string) => manager.updateSettings({ defaultModel: v }),
            }),
          ),
        ),
      ),

      // Iteration Defaults
      Box(
        {
          borderStyle: 'single',
          borderColor: COLORS.borderMuted,
          padding: 1,
          marginBottom: 1,
          flexDirection: 'column',
        },
        Text({ content: '🔄 Iteration Defaults', fg: COLORS.cyan, bold: true }),

        Box(
          { flexDirection: 'row', gap: 2, marginTop: 1 },

          Box(
            { flexGrow: 1, flexDirection: 'column' },
            Text({ content: 'Min Iterations', fg: COLORS.muted }),
            Input({
              value: String(settings.defaultMinIterations),
              onInput: (v: string) =>
                manager.updateSettings({ defaultMinIterations: parseInt(v) || 1 }),
            }),
          ),

          Box(
            { flexGrow: 1, flexDirection: 'column' },
            Text({ content: 'Max Iterations', fg: COLORS.muted }),
            Input({
              value: settings.defaultMaxIterations > 0 ? String(settings.defaultMaxIterations) : '',
              placeholder: 'unlimited',
              onInput: (v: string) => {
                const n = parseInt(v);
                manager.updateSettings({ defaultMaxIterations: isNaN(n) ? 0 : n });
              },
            }),
          ),
        ),
      ),

      // Completion Promise
      Box(
        {
          borderStyle: 'single',
          borderColor: COLORS.borderMuted,
          padding: 1,
          marginBottom: 1,
          flexDirection: 'column',
        },
        Text({ content: '✅ Completion Detection', fg: COLORS.cyan, bold: true }),

        Text({ content: 'Completion Promise', fg: COLORS.muted, marginTop: 1 }),
        Input({
          value: settings.completionPromise,
          placeholder: 'Enter completion promise text...',
          height: 3,
          onInput: (v: string) => manager.updateSettings({ completionPromise: v }),
        }),

        Text({
          content: 'This text is used to detect when the agent has completed its task.',
          fg: COLORS.dim,
          marginTop: 1,
        }),
      ),

      // Log Settings
      Box(
        {
          borderStyle: 'single',
          borderColor: COLORS.borderMuted,
          padding: 1,
          marginBottom: 1,
          flexDirection: 'column',
        },
        Text({ content: '📝 Log Settings', fg: COLORS.cyan, bold: true }),

        Box(
          { flexDirection: 'row', gap: 3, marginTop: 1, flexWrap: 'wrap' },

          renderToggle({
            label: 'Enable Logging',
            value: settings.logEnabled,
            onChange: (v) => manager.updateSettings({ logEnabled: v }),
          }),

          renderToggle({
            label: 'Auto-scroll',
            value: settings.autoScroll,
            onChange: (v) => manager.updateSettings({ autoScroll: v }),
          }),
        ),

        Box(
          { flexDirection: 'row', gap: 2, marginTop: 1 },

          Box(
            { flexGrow: 1, flexDirection: 'column' },
            Text({ content: 'Log Directory', fg: COLORS.muted }),
            Input({
              value: settings.logDirectory,
              placeholder: '.ralph/logs',
              onInput: (v: string) => manager.updateSettings({ logDirectory: v }),
            }),
          ),

          Box(
            { width: 20, flexDirection: 'column' },
            Text({ content: 'Max Files', fg: COLORS.muted }),
            Input({
              value: String(settings.maxLogFiles),
              onInput: (v: string) =>
                manager.updateSettings({ maxLogFiles: parseInt(v) || 10 }),
            }),
          ),
        ),
      ),

      // UI Settings
      Box(
        {
          borderStyle: 'single',
          borderColor: COLORS.borderMuted,
          padding: 1,
          marginBottom: 1,
          flexDirection: 'column',
        },
        Text({ content: '🎨 UI Settings', fg: COLORS.cyan, bold: true }),

        Box(
          { flexDirection: 'row', gap: 3, marginTop: 1, flexWrap: 'wrap' },

          renderToggle({
            label: 'Show Timestamps',
            value: settings.showTimestamps,
            onChange: (v) => manager.updateSettings({ showTimestamps: v }),
          }),

          renderToggle({
            label: 'Compact Mode',
            value: settings.compactMode,
            onChange: (v) => manager.updateSettings({ compactMode: v }),
          }),

          renderToggle({
            label: 'Show Tool Counts',
            value: settings.showToolCounts,
            onChange: (v) => manager.updateSettings({ showToolCounts: v }),
          }),
        ),
      ),

      // Behavior Settings
      Box(
        {
          borderStyle: 'single',
          borderColor: COLORS.borderMuted,
          padding: 1,
          marginBottom: 1,
          flexDirection: 'column',
        },
        Text({ content: '⚡ Behavior', fg: COLORS.cyan, bold: true }),

        Box(
          { flexDirection: 'row', gap: 3, marginTop: 1, flexWrap: 'wrap' },

          renderToggle({
            label: 'Auto Commit',
            value: settings.autoCommit,
            onChange: (v) => manager.updateSettings({ autoCommit: v }),
          }),

          renderToggle({
            label: 'Allow All Permissions',
            value: settings.allowAllPermissions,
            onChange: (v) => manager.updateSettings({ allowAllPermissions: v }),
          }),

          renderToggle({
            label: 'Tasks Mode',
            value: settings.tasksMode,
            onChange: (v) => manager.updateSettings({ tasksMode: v }),
          }),
        ),
      ),
    ),

    // Footer with Actions
    Box(
      {
        borderStyle: 'single',
        borderColor: COLORS.borderMuted,
        padding: 1,
        flexDirection: 'row',
        justifyContent: 'space-between',
      },

      Box(
        { flexDirection: 'row', gap: 2 },
        renderButton({
          label: '💾 Save Settings',
          color: COLORS.success,
          onClick: () => {
            manager.saveSettings();
            manager.addNotification({
              type: 'success',
              message: 'Settings saved successfully',
              dismissable: true,
              timeout: 3000,
            });
          },
        }),
        renderButton({
          label: '↺ Reset to Defaults',
          color: COLORS.warning,
          onClick: () => {
            manager.resetSettings();
            manager.addNotification({
              type: 'info',
              message: 'Settings reset to defaults',
              dismissable: true,
              timeout: 3000,
            });
          },
        }),
      ),

      renderButton({
        label: '📋 Apply to Run Config',
        color: COLORS.primary,
        onClick: () => {
          manager.applySettingsToRunConfig();
          manager.addNotification({
            type: 'success',
            message: 'Settings applied to Run configuration',
            dismissable: true,
            timeout: 3000,
          });
        },
      }),
    ),
  );
}
