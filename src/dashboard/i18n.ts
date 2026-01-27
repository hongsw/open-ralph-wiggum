/**
 * Ralph Dashboard - Internationalization (i18n)
 * Supports English and Korean
 */

export type Language = 'en' | 'ko';

export interface Translations {
  // Header
  title: string;
  status: string;
  iteration: string;
  elapsed: string;

  // Status values
  statusIdle: string;
  statusRunning: string;
  statusCompleted: string;
  statusStopped: string;
  statusError: string;

  // Tabs
  tabRun: string;
  tabStatus: string;
  tabTasks: string;
  tabLogs: string;
  tabSettings: string;

  // Run tab
  prompt: string;
  noPrompt: string;
  linesTotal: string;
  agent: string;
  model: string;
  iterations: string;
  output: string;
  default: string;

  // Status tab
  loopStatus: string;
  filesModified: string;

  // Tasks tab
  tasks: string;
  noTasks: string;
  completed: string;

  // Logs tab
  logs: string;
  entries: string;

  // Settings tab
  settings: string;
  defaultAgent: string;
  defaultModel: string;
  minIterations: string;
  maxIterations: string;
  logDirectory: string;
  unlimited: string;
  none: string;
  editSettings: string;

  // Startup menu
  selectPromptSource: string;
  loadFromFile: string;
  filesFound: string;
  noFilesFound: string;
  enterPromptManually: string;
  quit: string;
  specFilesHint: string;
  cliHint: string;

  // File select
  selectFile: string;
  availableSpecFiles: string;
  fileSelectHelp: string;

  // Prompt input
  enterPrompt: string;
  promptInputHint: string;

  // Footer shortcuts
  shortcutTabs: string;
  shortcutStart: string;
  shortcutStop: string;
  shortcutNew: string;
  shortcutReload: string;
  shortcutQuit: string;
  shortcutMenu: string;
  shortcutNavigate: string;
  shortcutSelect: string;
  shortcutBack: string;
  shortcutQuickSelect: string;
  tools: string;
  files: string;

  // Messages
  loaded: string;
  reloaded: string;
  promptEnteredManually: string;
  noSpecFilesFound: string;
  startingLoop: string;
  loopStopped: string;
  completionDetected: string;
  maxIterationsReached: string;
}

const EN: Translations = {
  title: '🐽 Ralph Dashboard',
  status: 'Status',
  iteration: 'Iteration',
  elapsed: 'Elapsed',

  statusIdle: 'IDLE',
  statusRunning: 'RUNNING',
  statusCompleted: 'COMPLETED',
  statusStopped: 'STOPPED',
  statusError: 'ERROR',

  tabRun: 'Run',
  tabStatus: 'Status',
  tabTasks: 'Tasks',
  tabLogs: 'Logs',
  tabSettings: 'Settings',

  prompt: '📝 Prompt',
  noPrompt: '(No prompt - press Enter or N to set)',
  linesTotal: 'lines total',
  agent: 'Agent',
  model: 'Model',
  iterations: 'Iterations',
  output: '📤 Output',
  default: 'default',

  loopStatus: '🔄 Loop Status',
  filesModified: '📁 Files Modified',

  tasks: '📋 Tasks',
  noTasks: 'No tasks. Use --tasks flag.',
  completed: 'completed',

  logs: '📝 Logs',
  entries: 'entries',

  settings: '⚙️ Settings',
  defaultAgent: 'Default Agent',
  defaultModel: 'Default Model',
  minIterations: 'Min Iterations',
  maxIterations: 'Max Iterations',
  logDirectory: 'Log Directory',
  unlimited: 'unlimited',
  none: '(none)',
  editSettings: 'Edit .ralph/dashboard-settings.json to change',

  selectPromptSource: '📋 Select Prompt Source',
  loadFromFile: 'Load from file',
  filesFound: 'files found',
  noFilesFound: 'no spec files found',
  enterPromptManually: 'Enter prompt manually',
  quit: 'Quit',
  specFilesHint: 'Spec files: SPEC.md, PLAN.md, TASK.md, TODO.md, PROMPT.md, .ralph/*.md',
  cliHint: 'Or use: ralph-dashboard --prompt "your prompt" | --spec SPEC.md',

  selectFile: 'Select File',
  availableSpecFiles: '📁 Available Spec Files',
  fileSelectHelp: '↑↓:Navigate | 1-9:Quick | Enter:Load | Esc:Back | Q:Quit',

  enterPrompt: 'Enter Prompt',
  promptInputHint: 'Enter your prompt (press Enter twice to finish, Ctrl+C to cancel):',

  shortcutTabs: '←→:Tab',
  shortcutStart: 'Enter:Start',
  shortcutStop: 'X:Stop',
  shortcutNew: 'N:New',
  shortcutReload: 'R:Reload',
  shortcutQuit: 'Q:Quit',
  shortcutMenu: 'Enter:Menu',
  shortcutNavigate: '↑↓:Navigate',
  shortcutSelect: 'Enter:Select',
  shortcutBack: 'Esc:Back',
  shortcutQuickSelect: '1-9:Quick',
  tools: 'Tools',
  files: 'Files',

  loaded: 'Loaded',
  reloaded: 'Reloaded',
  promptEnteredManually: 'Prompt entered manually',
  noSpecFilesFound: 'No spec files found',
  startingLoop: 'Starting loop with agent',
  loopStopped: 'Loop stopped by user',
  completionDetected: 'Completion detected! Loop finished.',
  maxIterationsReached: 'Max iterations reached',
};

const KO: Translations = {
  title: '🐽 Ralph 대시보드',
  status: '상태',
  iteration: '반복',
  elapsed: '경과',

  statusIdle: '대기중',
  statusRunning: '실행중',
  statusCompleted: '완료',
  statusStopped: '중지됨',
  statusError: '오류',

  tabRun: '실행',
  tabStatus: '상태',
  tabTasks: '작업',
  tabLogs: '로그',
  tabSettings: '설정',

  prompt: '📝 프롬프트',
  noPrompt: '(프롬프트 없음 - Enter 또는 N 키로 설정)',
  linesTotal: '줄',
  agent: '에이전트',
  model: '모델',
  iterations: '반복',
  output: '📤 출력',
  default: '기본값',

  loopStatus: '🔄 루프 상태',
  filesModified: '📁 수정된 파일',

  tasks: '📋 작업 목록',
  noTasks: '작업 없음. --tasks 옵션을 사용하세요.',
  completed: '완료',

  logs: '📝 로그',
  entries: '항목',

  settings: '⚙️ 설정',
  defaultAgent: '기본 에이전트',
  defaultModel: '기본 모델',
  minIterations: '최소 반복',
  maxIterations: '최대 반복',
  logDirectory: '로그 디렉토리',
  unlimited: '무제한',
  none: '(없음)',
  editSettings: '.ralph/dashboard-settings.json 파일을 편집하여 변경',

  selectPromptSource: '📋 프롬프트 소스 선택',
  loadFromFile: '파일에서 불러오기',
  filesFound: '개 파일 발견',
  noFilesFound: '스펙 파일 없음',
  enterPromptManually: '직접 프롬프트 입력',
  quit: '종료',
  specFilesHint: '스펙 파일: SPEC.md, PLAN.md, TASK.md, TODO.md, PROMPT.md, .ralph/*.md',
  cliHint: '또는: ralph-dashboard --prompt "프롬프트" | --spec SPEC.md',

  selectFile: '파일 선택',
  availableSpecFiles: '📁 사용 가능한 스펙 파일',
  fileSelectHelp: '↑↓:이동 | 1-9:빠른선택 | Enter:불러오기 | Esc:뒤로 | Q:종료',

  enterPrompt: '프롬프트 입력',
  promptInputHint: '프롬프트를 입력하세요 (Enter 두 번으로 완료, Ctrl+C로 취소):',

  shortcutTabs: '←→:탭',
  shortcutStart: 'Enter:시작',
  shortcutStop: 'X:중지',
  shortcutNew: 'N:새로',
  shortcutReload: 'R:새로고침',
  shortcutQuit: 'Q:종료',
  shortcutMenu: 'Enter:메뉴',
  shortcutNavigate: '↑↓:이동',
  shortcutSelect: 'Enter:선택',
  shortcutBack: 'Esc:뒤로',
  shortcutQuickSelect: '1-9:빠른선택',
  tools: '도구',
  files: '파일',

  loaded: '불러옴',
  reloaded: '다시 불러옴',
  promptEnteredManually: '프롬프트 직접 입력됨',
  noSpecFilesFound: '스펙 파일을 찾을 수 없음',
  startingLoop: '에이전트로 루프 시작',
  loopStopped: '사용자가 루프를 중지함',
  completionDetected: '완료 감지! 루프 종료.',
  maxIterationsReached: '최대 반복 횟수 도달',
};

const translations: Record<Language, Translations> = { en: EN, ko: KO };

let currentLang: Language = 'en';

/**
 * Detect system language
 */
export function detectLanguage(): Language {
  const lang = process.env.LANG || process.env.LC_ALL || process.env.LC_MESSAGES || '';
  if (lang.toLowerCase().startsWith('ko')) {
    return 'ko';
  }
  return 'en';
}

/**
 * Set the current language
 */
export function setLanguage(lang: Language): void {
  currentLang = lang;
}

/**
 * Get current language
 */
export function getLanguage(): Language {
  return currentLang;
}

/**
 * Get translation for a key
 */
export function t(key: keyof Translations): string {
  return translations[currentLang][key];
}

/**
 * Get all translations for current language
 */
export function getTranslations(): Translations {
  return translations[currentLang];
}

/**
 * Initialize i18n with auto-detection
 */
export function initI18n(): void {
  currentLang = detectLanguage();
}
