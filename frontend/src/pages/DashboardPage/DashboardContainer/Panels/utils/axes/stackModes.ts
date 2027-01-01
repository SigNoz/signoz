import type {
	DashboardtypesAxesDTO,
	DashboardtypesStackModeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { StackMode } from 'lib/uPlotV2/config/types';
import type { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import { PRIMARY_SCALE_KEY } from 'lib/uPlotV2/constants';

import { resolveStackMode } from '../chartAppearance/resolvers';
import { secondaryScaleKey } from './resolveAxes';

/** Stacks each secondary axis in its own mode; the primary's is declared on the chart. */
export function setSecondaryStackModes(
	builder: UPlotConfigBuilder,
	axes: DashboardtypesAxesDTO | undefined,
): void {
	(axes?.secondary ?? []).forEach((axis) => {
		builder.setStackMode(
			resolveStackMode(axis.stack),
			secondaryScaleKey(axis.id),
		);
	});
}

/** The scales whose series stack, the primary one in `primaryStack`. */
export function resolveStackedScaleKeys(
	primaryStack: DashboardtypesStackModeDTO | undefined,
	axes: DashboardtypesAxesDTO | undefined,
): Set<string> {
	const stackByScaleKey = [
		{ scaleKey: PRIMARY_SCALE_KEY, stack: primaryStack },
		...(axes?.secondary ?? []).map(({ id, stack }) => ({
			scaleKey: secondaryScaleKey(id),
			stack,
		})),
	];
	return new Set(
		stackByScaleKey
			.filter(({ stack }) => resolveStackMode(stack) !== StackMode.None)
			.map(({ scaleKey }) => scaleKey),
	);
}
