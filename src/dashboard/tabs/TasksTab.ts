/**
 * Ralph Dashboard - Tasks Tab
 */

import { Box, Text, Input, ScrollBox } from '@opentui/core';
import { DashboardState, Task } from '../types';
import { DashboardStateManager } from '../state-manager';
import { COLORS, getTaskStatusColor } from '../utils/colors';
import { getTaskStatusIcon, truncate } from '../utils/formatters';
import { renderButton } from '../components/Button';
import { renderTaskProgress } from '../components/ProgressBar';
import { renderToggle } from '../components/Toggle';

// Local state for new task input
let newTaskInput = '';

export function renderTasksTab(state: DashboardState, manager: DashboardStateManager): any {
  const { tasks, runConfig, ui } = state;
  const completedCount = tasks.filter(t => t.status === 'complete').length;

  return Box(
    { flexDirection: 'column', width: '100%', height: '100%', gap: 1 },

    // Header with Progress
    Box(
      {
        borderStyle: 'rounded',
        borderColor: COLORS.primary,
        padding: 1,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
      },
      Text({ content: '📋 Task Manager', fg: COLORS.primary, bold: true }),
      renderTaskProgress(completedCount, tasks.length),
      renderToggle({
        label: 'Tasks Mode',
        value: runConfig.tasksMode,
        onChange: (v) => manager.updateRunConfig({ tasksMode: v }),
      }),
    ),

    // Add Task Section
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
        Input({
          value: newTaskInput,
          placeholder: 'Enter new task description...',
          onInput: (v: string) => { newTaskInput = v; },
        }),
      ),
      renderButton({
        label: '+ Add',
        color: COLORS.success,
        enabled: newTaskInput.length > 0,
        onClick: () => {
          if (newTaskInput.trim()) {
            manager.addTask(newTaskInput.trim());
            newTaskInput = '';
          }
        },
      }),
    ),

    // Task List
    ScrollBox(
      {
        flexGrow: 1,
        borderStyle: 'single',
        borderColor: COLORS.borderMuted,
        padding: 1,
      },
      tasks.length > 0
        ? tasks.map((task, index) =>
            renderTaskRow(task, index, index === ui.selectedTaskIndex, manager)
          )
        : Box(
            { flexDirection: 'column', alignItems: 'center', padding: 2 },
            Text({ content: '📝 No tasks yet', fg: COLORS.muted }),
            Text({ content: 'Add a task above or use "ralph --add-task"', fg: COLORS.dim }),
          ),
    ),

    // Task Controls Footer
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
        Text({ content: 'J/K: Navigate', fg: COLORS.dim }),
        Text({ content: 'Space: Toggle Status', fg: COLORS.dim }),
        Text({ content: 'D: Delete', fg: COLORS.dim }),
      ),
      tasks.length > 0
        ? renderButton({
            label: '🗑 Delete Selected',
            color: COLORS.error,
            enabled: tasks.length > 0,
            onClick: () => manager.removeTask(ui.selectedTaskIndex),
          })
        : null,
    ),
  );
}

function renderTaskRow(
  task: Task,
  index: number,
  isSelected: boolean,
  manager: DashboardStateManager
): any {
  const statusIcon = getTaskStatusIcon(task.status);
  const statusColor = getTaskStatusColor(task.status);

  return Box(
    {
      flexDirection: 'column',
      marginBottom: 1,
      backgroundColor: isSelected ? COLORS.bgLight : undefined,
      borderStyle: isSelected ? 'single' : undefined,
      borderColor: isSelected ? COLORS.primary : undefined,
      padding: isSelected ? 1 : 0,
      key: `task-${index}`,
      onMouseDown: () => manager.selectTask(index),
    },

    // Main task row
    Box(
      {
        flexDirection: 'row',
        gap: 2,
        alignItems: 'center',
      },
      Text({
        content: `${index + 1}.`,
        fg: COLORS.muted,
        width: 3,
      }),
      Text({
        content: statusIcon,
        width: 2,
        onMouseDown: () => manager.toggleTaskStatus(index),
      }),
      Text({
        content: truncate(task.text, 60),
        fg: task.status === 'complete' ? COLORS.dim : COLORS.white,
        strikethrough: task.status === 'complete',
      }),
      Text({
        content: task.status,
        fg: statusColor,
        width: 12,
      }),
    ),

    // Subtasks
    task.subtasks.length > 0
      ? Box(
          { flexDirection: 'column', marginLeft: 4, marginTop: 1 },
          ...task.subtasks.map((subtask, subIndex) =>
            Box(
              { flexDirection: 'row', gap: 2, key: `subtask-${index}-${subIndex}` },
              Text({ content: getTaskStatusIcon(subtask.status), width: 2 }),
              Text({
                content: truncate(subtask.text, 50),
                fg: subtask.status === 'complete' ? COLORS.dim : COLORS.muted,
              }),
            )
          ),
        )
      : null,
  );
}
