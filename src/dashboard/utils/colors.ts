/**
 * Ralph Dashboard - Color Palette
 */

export const COLORS = {
  // Primary colors
  primary: '#00BFFF',     // Deep sky blue
  secondary: '#6C757D',   // Gray

  // Status colors
  success: '#00FF00',     // Green
  warning: '#FFFF00',     // Yellow
  error: '#FF4444',       // Red
  info: '#00BFFF',        // Blue

  // Text colors
  white: '#FFFFFF',
  black: '#000000',
  muted: '#888888',       // Gray
  dim: '#555555',         // Darker gray

  // Accent colors
  cyan: '#00FFFF',
  magenta: '#FF00FF',
  orange: '#FFA500',
  purple: '#9B59B6',

  // Tab colors
  tabActive: '#00BFFF',
  tabInactive: '#555555',

  // Border colors
  borderPrimary: '#00BFFF',
  borderMuted: '#444444',
  borderSuccess: '#00FF00',
  borderWarning: '#FFFF00',
  borderError: '#FF4444',

  // Background colors
  bgDark: '#1A1A1A',
  bgMedium: '#2D2D2D',
  bgLight: '#3D3D3D',
};

export function getStatusColor(status: string): string {
  switch (status) {
    case 'running':
      return COLORS.success;
    case 'completed':
      return COLORS.cyan;
    case 'stopped':
      return COLORS.warning;
    case 'error':
      return COLORS.error;
    case 'idle':
    default:
      return COLORS.muted;
  }
}

export function getLogLevelColor(level: string): string {
  switch (level) {
    case 'debug':
      return COLORS.dim;
    case 'info':
      return COLORS.white;
    case 'warn':
      return COLORS.warning;
    case 'error':
      return COLORS.error;
    default:
      return COLORS.white;
  }
}

export function getTaskStatusColor(status: string): string {
  switch (status) {
    case 'complete':
      return COLORS.success;
    case 'in-progress':
      return COLORS.warning;
    case 'todo':
    default:
      return COLORS.muted;
  }
}
