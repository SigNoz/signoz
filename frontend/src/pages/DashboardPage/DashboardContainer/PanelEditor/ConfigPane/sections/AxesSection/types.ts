import type { ChangeEvent } from 'react';
import type {
	DashboardtypesPrecisionOptionDTO,
	DashboardtypesSecondaryAxisDTO,
	DashboardtypesSecondaryAxisSideDTO,
	DashboardtypesStackModeDTO,
} from 'api/generated/services/sigNoz.schemas';

import type { AxisBounds } from './AxisRangeField';

export interface UseSecondaryAxisCallbacksArgs {
	axis: DashboardtypesSecondaryAxisDTO;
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
}
