/**
 * Ralph Dashboard - Run Tab
 */

import { Box, Text, Input, Select, ScrollBox } from '@opentui/core';
import { DashboardState, AgentType } from '../types';
import { DashboardStateManager } from '../state-manager';
import { COLORS } from '../utils/colors';
import { formatToolSummary, truncate } from '../utils/formatters';
import { renderButton, renderStartButton, renderStopButton } from '../components/Button';
import { renderToggle } from '../components/Toggle';

export function renderRunTab(state: DashboardState, manager: DashboardStateManager): any {
  const { runConfig, loopState, outputLines, toolCounts } = state;
  const isRunning = loopState.status === 'running';

  return Box(
    { flexDirection: 'row', width: '100%', height: '100%', gap: 2 },

    // Left Panel - Configuration
    Box(
      { flexDirection: 'column', width: '45%', gap: 1 },

      // Prompt Input Section
      Box(
        {
          borderStyle: 'rounded',
          borderColor: COLORS.primary,
          padding: 1,
          flexDirection: 'column',
        },
        Text({ content: '📝 Prompt', fg: COLORS.primary, bold: true }),
        Input({
          value: runConfig.prompt,
          placeholder: 'Enter your task description...',
          height: 4,
          disabled: isRunning,
          onInput: (value: string) => manager.updateRunConfig({ prompt: value }),
        }),
      ),

      // Agent & Model Selection
      Box(
        { flexDirection: 'row', gap: 2 },

        // Agent Select
        Box(
          {
            borderStyle: 'single',
            borderColor: COLORS.borderMuted,
            padding: 1,
            flexGrow: 1,
          },
          Text({ content: 'Agent', fg: COLORS.muted }),
          Select({
            options: [
              { name: 'OpenCode', description: 'Default, supports local models', value: 'opencode' },
              { name: 'Claude Code', description: 'Anthropic Claude CLI', value: 'claude-code' },
              { name: 'Codex', description: 'OpenAI Codex CLI', value: 'codex' },
            ],
            selectedIndex: ['opencode', 'claude-code', 'codex'].indexOf(runConfig.agent),
            disabled: isRunning,
            onItemSelected: (opt: any) => manager.updateRunConfig({ agent: opt.value as AgentType }),
          }),
        ),

        // Model Input
        Box(
          {
            borderStyle: 'single',
            borderColor: COLORS.borderMuted,
            padding: 1,
            flexGrow: 1,
          },
          Text({ content: 'Model (optional)', fg: COLORS.muted }),
          Input({
            value: runConfig.model,
            placeholder: 'e.g., llamacpp/GLM-4.7-Flash',
            disabled: isRunning,
            onInput: (value: string) => manager.updateRunConfig({ model: value }),
          }),
        ),
      ),

      // Iteration Settings
      Box(
        {
          borderStyle: 'single',
          borderColor: COLORS.borderMuted,
          padding: 1,
          flexDirection: 'row',
          gap: 2,
        },
        Box(
          { flexGrow: 1 },
          Text({ content: 'Min Iterations', fg: COLORS.muted }),
          Input({
            value: String(runConfig.minIterations),
            disabled: isRunning,
            onInput: (v: string) => manager.updateRunConfig({ minIterations: parseInt(v) || 1 }),
          }),
        ),
        Box(
          { flexGrow: 1 },
          Text({ content: 'Max Iterations', fg: COLORS.muted }),
          Input({
            value: runConfig.maxIterations > 0 ? String(runConfig.maxIterations) : '',
            placeholder: 'unlimited',
            disabled: isRunning,
            onInput: (v: string) => {
              const n = parseInt(v);
              manager.updateRunConfig({ maxIterations: isNaN(n) ? 0 : n });
            },
          }),
        ),
      ),

      // Options Toggles
      Box(
        {
          borderStyle: 'single',
          borderColor: COLORS.borderMuted,
          padding: 1,
          flexDirection: 'column',
          gap: 1,
        },
        Text({ content: 'Options', fg: COLORS.muted }),
        Box(
          { flexDirection: 'row', gap: 3, flexWrap: 'wrap' },
          renderToggle({
            label: 'Tasks Mode',
            value: runConfig.tasksMode,
            disabled: isRunning,
            onChange: (v) => manager.updateRunConfig({ tasksMode: v }),
          }),
          renderToggle({
            label: 'Auto Commit',
            value: runConfig.autoCommit,
            disabled: isRunning,
            onChange: (v) => manager.updateRunConfig({ autoCommit: v }),
          }),
          renderToggle({
            label: 'Allow All',
            value: runConfig.allowAllPermissions,
            disabled: isRunning,
            onChange: (v) => manager.updateRunConfig({ allowAllPermissions: v }),
          }),
        ),
      ),

      // Control Buttons
      Box(
        { flexDirection: 'row', gap: 2, marginTop: 1 },
        renderStartButton(!isRunning && runConfig.prompt.length > 0, () => manager.emit('action', 'startLoop')),
        renderStopButton(isRunning, () => manager.emit('action', 'stopLoop')),
        renderButton({
          label: '↺ Reset',
          color: COLORS.warning,
          enabled: !isRunning,
          onClick: () => manager.resetRunConfig(),
        }),
      ),
    ),

    // Right Panel - Live Output
    Box(
      {
        flexDirection: 'column',
        flexGrow: 1,
        borderStyle: 'rounded',
        borderColor: COLORS.borderMuted,
      },

      // Output Header
      Box(
        {
          flexDirection: 'row',
          justifyContent: 'space-between',
          padding: 1,
          borderStyle: 'single',
          borderColor: COLORS.borderMuted,
          border: [false, false, true, false],
        },
        Text({ content: '📤 Live Output', fg: COLORS.cyan, bold: true }),
        Text({
          content: `Tools: ${formatToolSummary(toolCounts)}`,
          fg: COLORS.muted,
        }),
      ),

      // Scrollable Output
      ScrollBox(
        {
          flexGrow: 1,
          padding: 1,
          stickyScroll: true,
          stickyStart: 'bottom',
        },
        ...outputLines.slice(-50).map((line, i) =>
          Text({
            content: truncate(line, 80),
            fg: line.includes('error') || line.includes('Error') ? COLORS.error :
                line.includes('warn') || line.includes('Warn') ? COLORS.warning :
                COLORS.white,
            key: `out-${i}`,
          })
        ),
      ),
    ),
  );
}
