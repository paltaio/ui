import {
	iconStatusDangerFill,
	iconStatusInfoFill,
	iconStatusNeutral,
	iconStatusProgressFill,
	iconStatusSuccessFill,
	iconStatusWarningFill
} from '../../icons/index.js';
import type { IconData } from '../../icons/types.js';
import type { BadgeTone } from '../badge/types.js';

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
