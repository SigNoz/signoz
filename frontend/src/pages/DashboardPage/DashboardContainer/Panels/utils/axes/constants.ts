import { DashboardtypesAxisSideDTO } from 'api/generated/services/sigNoz.schemas';
import type { AxisProps } from 'lib/uPlotV2/config/types';
import { AXIS_SIDE } from 'lib/uPlotV2/constants';

/** How `thresholds[].axisId` and the axis editor name the primary axis, which has no id. */
export const PRIMARY_AXIS_ID = '';

/** Keyed by the value both side enums share. */
export const UPLOT_SIDE: Record<
	`${DashboardtypesAxisSideDTO}`,
	NonNullable<AxisProps['side']>
> = {
	[DashboardtypesAxisSideDTO.left]: AXIS_SIDE.Left,
	[DashboardtypesAxisSideDTO.right]: AXIS_SIDE.Right,
};
