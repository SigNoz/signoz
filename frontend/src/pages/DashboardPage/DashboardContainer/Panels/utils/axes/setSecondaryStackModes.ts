import type { DashboardtypesAxesDTO } from 'api/generated/services/sigNoz.schemas';
import type { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';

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
