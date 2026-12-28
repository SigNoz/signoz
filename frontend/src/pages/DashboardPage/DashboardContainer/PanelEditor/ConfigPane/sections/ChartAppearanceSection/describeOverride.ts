import {
	DashboardtypesFillModeDTO,
	DashboardtypesLineInterpolationDTO,
	DashboardtypesLineStyleDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { QueryAppearanceSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { resolveSpanGaps } from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/resolvers';

import { formatOpacity } from './utils';

const LINE_STYLE_TEXT: Record<DashboardtypesLineStyleDTO, string> = {
	[DashboardtypesLineStyleDTO.solid]: 'Solid line',
	[DashboardtypesLineStyleDTO.dashed]: 'Dashed',
};

const LINE_INTERPOLATION_TEXT: Record<
	DashboardtypesLineInterpolationDTO,
	string
> = {
	[DashboardtypesLineInterpolationDTO.linear]: 'Straight',
	[DashboardtypesLineInterpolationDTO.spline]: 'Smooth',
	[DashboardtypesLineInterpolationDTO.step_before]: 'Step before',
	[DashboardtypesLineInterpolationDTO.step_after]: 'Step after',
};

const FILL_MODE_TEXT: Record<DashboardtypesFillModeDTO, string> = {
	[DashboardtypesFillModeDTO.none]: 'No fill',
	[DashboardtypesFillModeDTO.solid]: 'Solid fill',
	[DashboardtypesFillModeDTO.gradient]: 'Gradient fill',
};

export const NO_OVERRIDE_TEXT = 'Same as panel';

/** What a query changes from the panel, in the order the fields are listed. */
export function describeOverride({
	lineStyle,
	lineInterpolation,
	fillMode,
	fillOpacity,
	showPoints,
	spanGaps,
	...rest
}: QueryAppearanceSlice): string {
	// A field added to the spec has to be described here too.
	rest satisfies Record<string, never>;
	const parts = [
		lineStyle && LINE_STYLE_TEXT[lineStyle],
		lineInterpolation && LINE_INTERPOLATION_TEXT[lineInterpolation],
		fillMode && FILL_MODE_TEXT[fillMode],
		typeof fillOpacity === 'number' && `${formatOpacity(fillOpacity)} opacity`,
		typeof showPoints === 'boolean' && (showPoints ? 'Points' : 'No points'),
		spanGaps &&
			(resolveSpanGaps(spanGaps) === true ? 'Gaps connected' : 'Gaps shown'),
	].filter(Boolean);
	return parts.join(' · ') || NO_OVERRIDE_TEXT;
}
