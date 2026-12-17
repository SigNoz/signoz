import { renderHook } from '@testing-library/react';
import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import type { BuilderQuery } from 'types/api/v5/queryRange';

import { useSeriesTooltipDrilldown } from '../useSeriesTooltipDrilldown';

jest.mock('../../utils/drilldown/chartClickTimeRange', () => ({
	stepClickTimeRange: ({
		clickedDataTimestamp,
	}: {
		clickedDataTimestamp: number;
	}): unknown => ({
		startTime: clickedDataTimestamp - 60,
		endTime: clickedDataTimestamp + 60,
	}),
}));

const series = [
	{ queryName: 'A', labels: { 'service.name': 'frontend' }, values: [] },
] as unknown as PanelSeries[];
const builderQueries = [
	{
		name: 'A',
		signal: TelemetrytypesSignalDTO.traces,
		groupBy: [{ name: 'service.name', fieldDataType: 'string' }],
	},
] as unknown as BuilderQuery[];

const args = {
	seriesIndex: 1,
	seriesLabel: 'frontend',
	seriesColor: '#0f0',
	xValue: 1_000,
	dismiss: jest.fn(),
};

describe('useSeriesTooltipDrilldown', () => {
	it('docks on click even with drilldown off, but renders no actions', () => {
		const { result } = renderHook(() =>
			useSeriesTooltipDrilldown({
				tooltipDrilldown: undefined,
				series,
				builderQueries,
				response: undefined,
			}),
		);
		expect(result.current.shouldPinOnClick()).toBe(true);
		expect(result.current.renderTooltipActions).toBeUndefined();
	});

	it('docks on click and renders the actions with the series context and its window', () => {
		const renderActions = jest.fn(() => null);
		const { result } = renderHook(() =>
			useSeriesTooltipDrilldown({
				tooltipDrilldown: { renderActions },
				series,
				builderQueries,
				response: undefined,
			}),
		);

		expect(result.current.shouldPinOnClick?.()).toBe(true);
		result.current.renderTooltipActions?.(args);
		expect(renderActions).toHaveBeenCalledWith(
			expect.objectContaining({
				context: expect.objectContaining({
					queryName: 'A',
					label: 'frontend',
					seriesColor: '#0f0',
					timeRange: { startTime: 940, endTime: 1_060 },
				}),
			}),
		);
	});

	it('passes a null context for a series it cannot drill', () => {
		const renderActions = jest.fn(() => null);
		const { result } = renderHook(() =>
			useSeriesTooltipDrilldown({
				tooltipDrilldown: { renderActions },
				series,
				builderQueries,
				response: undefined,
			}),
		);

		result.current.renderTooltipActions?.({ ...args, seriesIndex: 7 });
		expect(renderActions).toHaveBeenCalledWith(
			expect.objectContaining({ context: null }),
		);
	});
});
