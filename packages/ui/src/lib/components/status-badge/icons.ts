import {
	iconStatusDanger,
	iconStatusDisabled,
	iconStatusInfo,
	iconStatusNeutral,
	iconStatusSuccess,
	iconStatusWarning
} from '../../icons/index.js';
import type { IconData } from '../../icons/types.js';
import type { BadgeTone } from '../badge/types.js';

/** The icon of each status. */
export const statusIcons: Record<BadgeTone, IconData> = {
	neutral: iconStatusNeutral,
	success: iconStatusSuccess,
	info: iconStatusInfo,
	warning: iconStatusWarning,
	danger: iconStatusDanger,
	disabled: iconStatusDisabled
};
