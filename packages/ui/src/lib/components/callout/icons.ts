import {
	iconStatusDangerFill,
	iconStatusInfoFill,
	iconStatusSuccessFill,
	iconStatusWarningFill
} from '../../icons/index.js';
import type { IconData } from '../../icons/types.js';
import type { CalloutTone } from './types.js';

export const calloutIcons: Record<CalloutTone, IconData> = {
	neutral: iconStatusInfoFill,
	info: iconStatusInfoFill,
	success: iconStatusSuccessFill,
	warning: iconStatusWarningFill,
	danger: iconStatusDangerFill
};
