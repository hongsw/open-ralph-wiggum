/**
 * Ralph Dashboard - Type Definitions
 */

export type TabId = 'run' | 'status' | 'tasks' | 'logs' | 'settings';
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export type AgentType = 'opencode' | 'claude-code' | 'codex';
export type LoopStatus = 'idle' | 'running' | 'paused' | 'completed' | 'stopped' | 'error';
export type TaskStatus = 'todo' | 'in-progress' | 'complete';

export interface RunConfig {
  prompt: string;
  promptFile: string | null;
  agent: AgentType;
  model: string;
  minIterations: number;
  maxIterations: number;
  completionPromise: string;
  taskPromise: string;
  tasksMode: boolean;
  autoCommit: boolean;
  allowAllPermissions: boolean;
  disablePlugins: boolean;
}

export interface LoopState {
  status: LoopStatus;
  iteration: number;
  startedAt: string | null;
  elapsedMs: number;
  currentProc: any | null;
}

export interface LogEntry {
  timestamp: Date;
  level: LogLevel;
  message: string;
  source: 'ralph' | 'agent' | 'system';
  iteration?: number;
}

export interface Task {
  text: string;
  status: TaskStatus;
  subtasks: Task[];
  originalLine: string;
}

export interface IterationHistory {
  iteration: number;
  startedAt: string;
  endedAt: string;
  durationMs: number;
  toolsUsed: Record<string, number>;
  filesModified: string[];
  exitCode: number;
  completionDetected: boolean;
  errors: string[];
}

export interface RalphHistory {
  iterations: IterationHistory[];
  totalDurationMs: number;
  struggleIndicators: {
    repeatedErrors: Record<string, number>;
    noProgressIterations: number;
    shortIterations: number;
  };
}

export interface DashboardSettings {
  logDirectory: string;
  maxLogFiles: number;
  maxLogSizeKB: number;
  defaultAgent: AgentType;
  defaultModel: string;
  defaultMinIterations: number;
  defaultMaxIterations: number;
  defaultCompletionPromise: string;
  defaultTaskPromise: string;
  // Additional settings
  completionPromise: string;
  logEnabled: boolean;
  autoScroll: boolean;
  showTimestamps: boolean;
  compactMode: boolean;
  showToolCounts: boolean;
  autoCommit: boolean;
  allowAllPermissions: boolean;
  tasksMode: boolean;
}

export interface Notification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  message: string;
  dismissable: boolean;
  timeout?: number;
}

export interface UIState {
  focusedElement: string | null;
  notifications: Notification[];
  selectedTaskIndex: number;
}

export interface DashboardState {
  // Navigation
  activeTab: TabId;

  // Run Configuration
  runConfig: RunConfig;

  // Loop Execution State
  loopState: LoopState;

  // History & Metrics
  history: RalphHistory;

  // Tasks
  tasks: Task[];

  // Logs
  logs: LogEntry[];
  logFilter: LogLevel | 'all';
  logSearch: string;
  autoScroll: boolean;

  // Output
  outputLines: string[];
  toolCounts: Map<string, number>;
  filesModified: string[];
  errors: string[];

  // Settings (persisted)
  settings: DashboardSettings;

  // UI State
  ui: UIState;
}

// Default values
export const DEFAULT_SETTINGS: DashboardSettings = {
  logDirectory: '.ralph/logs',
  maxLogFiles: 10,
  maxLogSizeKB: 5120, // 5MB
  defaultAgent: 'opencode',
  defaultModel: '',
  defaultMinIterations: 1,
  defaultMaxIterations: 20,
  defaultCompletionPromise: 'COMPLETE',
  defaultTaskPromise: 'READY_FOR_NEXT_TASK',
  // Additional settings
  completionPromise: 'COMPLETE',
  logEnabled: true,
  autoScroll: true,
  showTimestamps: true,
  compactMode: false,
  showToolCounts: true,
  autoCommit: true,
  allowAllPermissions: true,
  tasksMode: false,
};

export const DEFAULT_RUN_CONFIG: RunConfig = {
  prompt: '',
  promptFile: null,
  agent: 'opencode',
  model: '',
  minIterations: 1,
  maxIterations: 20,
  completionPromise: 'COMPLETE',
  taskPromise: 'READY_FOR_NEXT_TASK',
  tasksMode: false,
  autoCommit: true,
  allowAllPermissions: true,
  disablePlugins: false,
};

export const DEFAULT_LOOP_STATE: LoopState = {
  status: 'idle',
  iteration: 0,
  startedAt: null,
  elapsedMs: 0,
  currentProc: null,
};

export function createDefaultState(): DashboardState {
  return {
    activeTab: 'run',
    runConfig: { ...DEFAULT_RUN_CONFIG },
    loopState: { ...DEFAULT_LOOP_STATE },
    history: {
      iterations: [],
      totalDurationMs: 0,
      struggleIndicators: {
        repeatedErrors: {},
        noProgressIterations: 0,
        shortIterations: 0,
      },
    },
    tasks: [],
    logs: [],
    logFilter: 'all',
    logSearch: '',
    autoScroll: true,
    outputLines: [],
    toolCounts: new Map(),
    filesModified: [],
    errors: [],
    settings: { ...DEFAULT_SETTINGS },
    ui: {
      focusedElement: null,
      notifications: [],
      selectedTaskIndex: 0,
    },
  };
}
