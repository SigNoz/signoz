import { UniversalYAxisUnit } from 'components/YAxisUnitSelector/types';

import type { CountUnit, SignalConfig } from './types';

export const FIRST_PAGE = 1;
export const INITIAL_PAGE_SIZE = 10;
export const SEARCH_PAGE_SIZE = 100;

export const NO_EXPIRY = 'No Expiry';

export const COUNT_MULTIPLIER: Record<CountUnit, number> = {
	thousand: 1000,
	million: 1000000,
	billion: 1000000000,
};

export const SIGNALS_CONFIG: SignalConfig[] = [
	{
		name: 'logs',
		usesCount: false,
		metricName: 'signoz.meter.log.size',
		yAxisUnit: UniversalYAxisUnit.BYTES_IEC,
		thresholdUnit: UniversalYAxisUnit.GIBIBYTES,
	},
	{
		name: 'traces',
		usesCount: false,
		metricName: 'signoz.meter.span.size',
		yAxisUnit: UniversalYAxisUnit.BYTES_IEC,
		thresholdUnit: UniversalYAxisUnit.GIBIBYTES,
	},
	{
		name: 'metrics',
		usesCount: true,
		metricName: 'signoz.meter.metric.datapoint.count',
		yAxisUnit: UniversalYAxisUnit.COUNT,
		thresholdUnit: UniversalYAxisUnit.COUNT,
	},
];
