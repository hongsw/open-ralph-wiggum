/**
 * Ralph Dashboard - Centralized State Manager
 */

import { EventEmitter } from 'events';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import {
  DashboardState,
  DashboardSettings,
  RunConfig,
  LoopState,
  LogEntry,
  LogLevel,
  Task,
  TabId,
  RalphHistory,
  createDefaultState,
  DEFAULT_SETTINGS,
} from './types';

export class DashboardStateManager extends EventEmitter {
  private state: DashboardState;
  private settingsPath: string;

  constructor(initialState: Partial<DashboardState> = {}) {
    super();
    this.state = { ...createDefaultState(), ...initialState };
    this.settingsPath = join(process.cwd(), '.ralph', 'dashboard-settings.json');
  }

  // ─── Getters ───────────────────────────────────────────────────────────────

  getState(): Readonly<DashboardState> {
    return this.state;
  }

  getTab(): TabId {
    return this.state.activeTab;
  }

  getRunConfig(): Readonly<RunConfig> {
    return this.state.runConfig;
  }

  getLoopState(): Readonly<LoopState> {
    return this.state.loopState;
  }

  getSettings(): Readonly<DashboardSettings> {
    return this.state.settings;
  }

  getHistory(): Readonly<RalphHistory> {
    return this.state.history;
  }

  getTasks(): Readonly<Task[]> {
    return this.state.tasks;
  }

  getLogs(): Readonly<LogEntry[]> {
    return this.state.logs;
  }

  // ─── Tab Navigation ────────────────────────────────────────────────────────

  setActiveTab(tab: TabId): void {
    if (this.state.activeTab !== tab) {
      this.state.activeTab = tab;
      this.emit('tabChanged', tab);
      this.emit('stateChanged', this.state);
    }
  }

  nextTab(): void {
    const tabs: TabId[] = ['run', 'status', 'tasks', 'logs', 'settings'];
    const currentIndex = tabs.indexOf(this.state.activeTab);
    const nextIndex = (currentIndex + 1) % tabs.length;
    this.setActiveTab(tabs[nextIndex]);
  }

  prevTab(): void {
    const tabs: TabId[] = ['run', 'status', 'tasks', 'logs', 'settings'];
    const currentIndex = tabs.indexOf(this.state.activeTab);
    const prevIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    this.setActiveTab(tabs[prevIndex]);
  }

  // ─── Run Configuration ─────────────────────────────────────────────────────

  updateRunConfig(updates: Partial<RunConfig>): void {
    this.state.runConfig = { ...this.state.runConfig, ...updates };
    this.emit('runConfigChanged', this.state.runConfig);
    this.emit('stateChanged', this.state);
  }

  resetRunConfig(): void {
    this.state.runConfig = {
      prompt: '',
      promptFile: null,
      agent: this.state.settings.defaultAgent,
      model: this.state.settings.defaultModel,
      minIterations: this.state.settings.defaultMinIterations,
      maxIterations: this.state.settings.defaultMaxIterations,
      completionPromise: this.state.settings.defaultCompletionPromise,
      taskPromise: this.state.settings.defaultTaskPromise,
      tasksMode: false,
      autoCommit: true,
      allowAllPermissions: true,
      disablePlugins: false,
    };
    this.emit('runConfigChanged', this.state.runConfig);
    this.emit('stateChanged', this.state);
  }

  // ─── Loop State ────────────────────────────────────────────────────────────

  updateLoopState(updates: Partial<LoopState>): void {
    this.state.loopState = { ...this.state.loopState, ...updates };
    this.emit('loopStateChanged', this.state.loopState);
    this.emit('stateChanged', this.state);
  }

  startLoop(): void {
    this.state.loopState = {
      status: 'running',
      iteration: 1,
      startedAt: new Date().toISOString(),
      elapsedMs: 0,
      currentProc: null,
    };
    this.state.outputLines = [];
    this.state.toolCounts = new Map();
    this.state.filesModified = [];
    this.state.errors = [];
    this.emit('loopStarted');
    this.emit('stateChanged', this.state);
  }

  stopLoop(): void {
    if (this.state.loopState.currentProc) {
      try {
        this.state.loopState.currentProc.kill();
      } catch {}
    }
    this.state.loopState.status = 'stopped';
    this.state.loopState.currentProc = null;
    this.emit('loopStopped');
    this.emit('stateChanged', this.state);
  }

  completeLoop(): void {
    this.state.loopState.status = 'completed';
    this.state.loopState.currentProc = null;
    this.emit('loopCompleted');
    this.emit('stateChanged', this.state);
  }

  incrementIteration(): void {
    this.state.loopState.iteration++;
    this.state.toolCounts = new Map();
    this.emit('iterationChanged', this.state.loopState.iteration);
    this.emit('stateChanged', this.state);
  }

  // ─── Output & Tools ────────────────────────────────────────────────────────

  addOutput(line: string): void {
    this.state.outputLines.push(line);
    if (this.state.outputLines.length > 1000) {
      this.state.outputLines = this.state.outputLines.slice(-500);
    }
    this.emit('outputAdded', line);
    this.emit('stateChanged', this.state);
  }

  clearOutput(): void {
    this.state.outputLines = [];
    this.emit('outputCleared');
    this.emit('stateChanged', this.state);
  }

  addTool(toolName: string): void {
    const count = this.state.toolCounts.get(toolName) || 0;
    this.state.toolCounts.set(toolName, count + 1);
    this.emit('toolUsed', toolName, count + 1);
    this.emit('stateChanged', this.state);
  }

  addFileModified(file: string): void {
    if (!this.state.filesModified.includes(file)) {
      this.state.filesModified.push(file);
      this.emit('fileModified', file);
      this.emit('stateChanged', this.state);
    }
  }

  addError(error: string): void {
    this.state.errors.push(error);
    this.emit('errorAdded', error);
    this.emit('stateChanged', this.state);
  }

  // ─── Logging ───────────────────────────────────────────────────────────────

  addLog(level: LogLevel, message: string, source: 'ralph' | 'agent' | 'system' = 'ralph'): void {
    const entry: LogEntry = {
      timestamp: new Date(),
      level,
      message,
      source,
      iteration: this.state.loopState.iteration || undefined,
    };
    this.state.logs.push(entry);

    // Trim logs if too many
    if (this.state.logs.length > 10000) {
      this.state.logs = this.state.logs.slice(-5000);
    }

    this.emit('logAdded', entry);
    this.emit('stateChanged', this.state);
  }

  setLogFilter(filter: LogLevel | 'all'): void {
    this.state.logFilter = filter;
    this.emit('stateChanged', this.state);
  }

  setLogSearch(search: string): void {
    this.state.logSearch = search;
    this.emit('stateChanged', this.state);
  }

  toggleAutoScroll(): void {
    this.state.autoScroll = !this.state.autoScroll;
    this.emit('stateChanged', this.state);
  }

  getFilteredLogs(): LogEntry[] {
    let logs = this.state.logs;

    // Filter by level
    if (this.state.logFilter !== 'all') {
      logs = logs.filter(l => l.level === this.state.logFilter);
    }

    // Filter by search
    if (this.state.logSearch) {
      const search = this.state.logSearch.toLowerCase();
      logs = logs.filter(l => l.message.toLowerCase().includes(search));
    }

    return logs;
  }

  // ─── Tasks ─────────────────────────────────────────────────────────────────

  setTasks(tasks: Task[]): void {
    this.state.tasks = tasks;
    this.emit('tasksChanged', tasks);
    this.emit('stateChanged', this.state);
  }

  addTask(description: string): void {
    const task: Task = {
      text: description,
      status: 'todo',
      subtasks: [],
      originalLine: `- [ ] ${description}`,
    };
    this.state.tasks.push(task);
    this.emit('taskAdded', task);
    this.emit('stateChanged', this.state);
  }

  removeTask(index: number): void {
    if (index >= 0 && index < this.state.tasks.length) {
      const removed = this.state.tasks.splice(index, 1)[0];
      this.emit('taskRemoved', removed, index);
      this.emit('stateChanged', this.state);
    }
  }

  toggleTaskStatus(index: number): void {
    if (index >= 0 && index < this.state.tasks.length) {
      const task = this.state.tasks[index];
      const statusCycle: ('todo' | 'in-progress' | 'complete')[] = ['todo', 'in-progress', 'complete'];
      const currentIndex = statusCycle.indexOf(task.status);
      task.status = statusCycle[(currentIndex + 1) % statusCycle.length];
      this.emit('taskStatusChanged', task, index);
      this.emit('stateChanged', this.state);
    }
  }

  selectTask(index: number): void {
    this.state.ui.selectedTaskIndex = Math.max(0, Math.min(index, this.state.tasks.length - 1));
    this.emit('stateChanged', this.state);
  }

  // ─── History ───────────────────────────────────────────────────────────────

  updateHistory(history: RalphHistory): void {
    this.state.history = history;
    this.emit('historyChanged', history);
    this.emit('stateChanged', this.state);
  }

  // ─── Settings ──────────────────────────────────────────────────────────────

  updateSettings(updates: Partial<DashboardSettings>): void {
    this.state.settings = { ...this.state.settings, ...updates };
    this.emit('settingsChanged', this.state.settings);
    this.emit('stateChanged', this.state);
  }

  async loadSettings(): Promise<void> {
    try {
      if (existsSync(this.settingsPath)) {
        const data = readFileSync(this.settingsPath, 'utf-8');
        const loaded = JSON.parse(data);
        this.state.settings = { ...DEFAULT_SETTINGS, ...loaded };
        this.emit('settingsLoaded', this.state.settings);
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  }

  async saveSettings(): Promise<void> {
    try {
      const dir = join(process.cwd(), '.ralph');
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
      writeFileSync(this.settingsPath, JSON.stringify(this.state.settings, null, 2));
      this.emit('settingsSaved');
    } catch (error) {
      console.error('Failed to save settings:', error);
    }
  }

  resetSettings(): void {
    this.state.settings = { ...DEFAULT_SETTINGS };
    this.emit('settingsChanged', this.state.settings);
    this.emit('stateChanged', this.state);
  }

  applySettingsToRunConfig(): void {
    this.state.runConfig = {
      ...this.state.runConfig,
      agent: this.state.settings.defaultAgent,
      model: this.state.settings.defaultModel,
      minIterations: this.state.settings.defaultMinIterations,
      maxIterations: this.state.settings.defaultMaxIterations,
      completionPromise: this.state.settings.completionPromise || this.state.settings.defaultCompletionPromise,
      taskPromise: this.state.settings.defaultTaskPromise,
      autoCommit: this.state.settings.autoCommit,
      allowAllPermissions: this.state.settings.allowAllPermissions,
      tasksMode: this.state.settings.tasksMode,
    };
    this.emit('runConfigChanged', this.state.runConfig);
    this.emit('stateChanged', this.state);
  }

  // ─── UI State ──────────────────────────────────────────────────────────────

  setFocusedElement(element: string | null): void {
    this.state.ui.focusedElement = element;
    this.emit('stateChanged', this.state);
  }

  addNotification(notification: Omit<Notification, 'id'>): void {
    const id = `notif-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const notif = { ...notification, id };
    this.state.ui.notifications.push(notif);
    this.emit('notificationAdded', notif);
    this.emit('stateChanged', this.state);

    if (notif.timeout) {
      setTimeout(() => this.dismissNotification(id), notif.timeout);
    }
  }

  dismissNotification(id: string): void {
    const index = this.state.ui.notifications.findIndex(n => n.id === id);
    if (index !== -1) {
      this.state.ui.notifications.splice(index, 1);
      this.emit('notificationDismissed', id);
      this.emit('stateChanged', this.state);
    }
  }
}

// Type for Notification without id
interface Notification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  message: string;
  dismissable: boolean;
  timeout?: number;
}
