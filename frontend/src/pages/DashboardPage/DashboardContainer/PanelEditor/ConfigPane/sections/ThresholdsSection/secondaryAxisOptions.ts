import { PRIMARY_AXIS_ID } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/constants';

import type { SectionEditorContext } from '../../sectionContext';
import {
	axisTitle,
	primaryAxisName,
	secondaryAxisName,
} from '../AxesSection/secondaryAxes';
import type { ThresholdAxisOption } from './rows/shared/ThresholdAxisSelect';

/** The primary axis first, then each secondary axis named by its unit. */
export function secondaryAxisOptions(
	yAxisUnit: string | undefined,
	secondaryAxes: SectionEditorContext['secondaryAxes'],
): ThresholdAxisOption[] {
	return [
		{
			value: PRIMARY_AXIS_ID,
			label: axisTitle(primaryAxisName(undefined), yAxisUnit),
			unit: yAxisUnit,
		},
		...(secondaryAxes ?? []).map((axis, index) => ({
			value: axis.id,
			label: axisTitle(secondaryAxisName(axis, index), axis.unit),
			unit: axis.unit || undefined,
		})),
	];
}
