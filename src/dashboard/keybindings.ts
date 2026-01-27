/**
 * Ralph Dashboard - Keyboard Shortcut Definitions
 */

import { TabId } from './types';

export interface KeyAction {
  action: string;
  params?: Record<string, any>;
  description: string;
}

export type KeyBindings = Record<string, KeyAction>;

export const GLOBAL_KEYBINDINGS: KeyBindings = {
  // Tab Navigation
  'ctrl+1': { action: 'switchTab', params: { tab: 'run' }, description: 'Go to Run tab' },
  'ctrl+2': { action: 'switchTab', params: { tab: 'status' }, description: 'Go to Status tab' },
  'ctrl+3': { action: 'switchTab', params: { tab: 'tasks' }, description: 'Go to Tasks tab' },
  'ctrl+4': { action: 'switchTab', params: { tab: 'logs' }, description: 'Go to Logs tab' },
  'ctrl+5': { action: 'switchTab', params: { tab: 'settings' }, description: 'Go to Settings tab' },
  'tab': { action: 'nextTab', description: 'Next tab' },
  'shift+tab': { action: 'prevTab', description: 'Previous tab' },

  // Global Actions
  'ctrl+c': { action: 'stopLoop', description: 'Stop running loop' },
  'ctrl+q': { action: 'quit', description: 'Quit dashboard' },
  'f1': { action: 'showHelp', description: 'Show help' },
  'ctrl+l': { action: 'clearOutput', description: 'Clear output' },
  'escape': { action: 'blur', description: 'Unfocus current element' },
};

export const TAB_KEYBINDINGS: Record<TabId, KeyBindings> = {
  run: {
    'ctrl+enter': { action: 'startLoop', description: 'Start loop' },
    'ctrl+s': { action: 'stopLoop', description: 'Stop loop' },
    'ctrl+r': { action: 'resetConfig', description: 'Reset configuration' },
    'ctrl+o': { action: 'openPromptFile', description: 'Open prompt file' },
    'ctrl+p': { action: 'focusPrompt', description: 'Focus prompt input' },
  },

  status: {
    'r': { action: 'refreshStatus', description: 'Refresh status' },
    'ctrl+h': { action: 'toggleHistory', description: 'Toggle history view' },
    'c': { action: 'addContext', description: 'Add context' },
  },

  tasks: {
    'a': { action: 'focusAddTask', description: 'Add new task' },
    'd': { action: 'deleteTask', description: 'Delete selected task' },
    'space': { action: 'toggleTask', description: 'Toggle task status' },
    'j': { action: 'nextTask', description: 'Move to next task' },
    'k': { action: 'prevTask', description: 'Move to previous task' },
    'enter': { action: 'editTask', description: 'Edit selected task' },
  },

  logs: {
    '/': { action: 'focusSearch', description: 'Focus search' },
    'ctrl+s': { action: 'saveLog', description: 'Save log to file' },
    'g': { action: 'scrollToTop', description: 'Scroll to top' },
    'G': { action: 'scrollToBottom', description: 'Scroll to bottom' },
    'ctrl+a': { action: 'toggleAutoScroll', description: 'Toggle auto-scroll' },
    'f': { action: 'cycleFilter', description: 'Cycle log filter' },
  },

  settings: {
    'ctrl+s': { action: 'saveSettings', description: 'Save settings' },
    'ctrl+r': { action: 'resetDefaults', description: 'Reset to defaults' },
  },
};

export function getShortcutsForTab(tab: TabId): KeyBindings {
  return { ...GLOBAL_KEYBINDINGS, ...TAB_KEYBINDINGS[tab] };
}

export function formatShortcutHelp(tab: TabId): string[] {
  const shortcuts = getShortcutsForTab(tab);
  return Object.entries(shortcuts)
    .map(([key, action]) => `${key.padEnd(12)} ${action.description}`)
    .sort();
}

export function getShortcutHint(tab: TabId): string {
  const hints: Record<TabId, string> = {
    run: 'Ctrl+Enter: Start | Ctrl+S: Stop | Ctrl+R: Reset',
    status: 'R: Refresh | C: Add Context',
    tasks: 'A: Add | D: Delete | Space: Toggle | J/K: Navigate',
    logs: '/: Search | Ctrl+S: Save | G/Shift+G: Top/Bottom',
    settings: 'Ctrl+S: Save | Ctrl+R: Reset',
  };
  return hints[tab];
}
