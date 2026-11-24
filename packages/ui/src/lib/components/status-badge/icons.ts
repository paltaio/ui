import {
	iconStatusDangerFill,
	iconStatusFailedFill,
	iconStatusInfoFill,
	iconStatusNeutral,
	iconStatusProgressFill,
	iconStatusRunning,
	iconStatusStoppedFill,
	iconStatusSuccessFill,
	iconStatusWaitingFill,
	iconStatusWarningFill
} from '../../icons/index.js';
import type { IconData } from '../../icons/types.js';
import type { BadgeTone } from '../badge/types.js';
import type { StatusBadgeState } from './types.js';

/** The glyph of each status. */
export const statusIcons: Record<BadgeTone, IconData> = {
	neutral: iconStatusNeutral,
	success: iconStatusSuccessFill,
	progress: iconStatusProgressFill,
	info: iconStatusInfoFill,
	warning: iconStatusWarningFill,
	danger: iconStatusDangerFill,
	disabled: iconStatusNeutral
};

/** The glyph of each state. */
export const stateIcons: Record<StatusBadgeState, IconData> = {
	done: iconStatusSuccessFill,
	running: iconStatusRunning,
	waiting: iconStatusWaitingFill,
	attention: iconStatusWarningFill,
	failed: iconStatusFailedFill,
	stopped: iconStatusStoppedFill
};

/** The tone of each state. */
export const stateTones: Record<StatusBadgeState, BadgeTone> = {
	done: 'success',
	running: 'progress',
	waiting: 'info',
	attention: 'warning',
	failed: 'danger',
	stopped: 'neutral'
};
