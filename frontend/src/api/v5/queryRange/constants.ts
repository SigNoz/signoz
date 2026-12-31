// V5 Query Range Constants

import { RequestType } from 'types/api/v5/queryRange';

// ===================== Request Type Constants =====================

export const REQUEST_TYPES: Record<string, RequestType> = {
	SCALAR: 'scalar',
	TIME_SERIES: 'time_series',
	RAW: 'raw',
	DISTRIBUTION: 'distribution',
	HEATMAP: 'heatmap',
} as const;
