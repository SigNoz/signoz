import type { ChangeEvent } from 'react';
import type {
	DashboardtypesLineInterpolationDTO,
	DashboardtypesLineStyleDTO,
	DashboardtypesPrecisionOptionDTO,
	DashboardtypesSecondaryAxisDTO,
	DashboardtypesSecondaryAxisSideDTO,
	DashboardtypesStackModeDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { PanelChartAppearanceSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import type { AxisBounds } from './AxisRangeField';

export interface UseSecondaryAxisCallbacksArgs {
	axis: DashboardtypesSecondaryAxisDTO;
	panelAppearance?: PanelChartAppearanceSlice;
	panelDecimals: DashboardtypesPrecisionOptionDTO;
	onChange: (next: DashboardtypesSecondaryAxisDTO) => void;
}

export interface UseSecondaryAxisCallbacksReturn {
	setSeries: (series: string[]) => void;
	setStack: (stack: DashboardtypesStackModeDTO) => void;
	setUnit: (unit: DashboardtypesSecondaryAxisDTO['unit']) => void;
	setDecimals: (decimals: DashboardtypesPrecisionOptionDTO) => void;
	setLabel: (event: ChangeEvent<HTMLInputElement>) => void;
	setSide: (side: DashboardtypesSecondaryAxisSideDTO) => void;
	setRange: (bounds: AxisBounds) => void;
	setScale: (scale: 'linear' | 'log') => void;
	setLineStyle: (lineStyle: DashboardtypesLineStyleDTO) => void;
	setLineInterpolation: (
		lineInterpolation: DashboardtypesLineInterpolationDTO,
	) => void;
}
