import {
	type DashboardtypesBarChartPanelSpecDTO,
	DashboardtypesStackModeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { UTC_TIMEZONE } from 'components/CustomTimePicker/timezoneUtils';
import { type ExtendedSeries, StackMode } from 'lib/uPlotV2/config/types';
import { PanelMode } from 'lib/visualization/panels/types';

import {
	axesOf,
	secondaryAxisOf,
} from '../../../../utils/axes/__tests__/fixtures';
import { buildBarChartConfig } from '../buildConfig';

describe('buildBarChartConfig partial buckets', () => {
	it('passes partial timestamps (epoch seconds) to the series', () => {
		const config = buildBarChartConfig({
			panelId: 'p1',
			spec: {} as DashboardtypesBarChartPanelSpecDTO,
			builderQueries: [],
			series: [
				{
					queryName: 'A',
					legend: 'A',
					labels: {},
					values: [
						{ timestamp: 1000, value: 1 },
						{ timestamp: 61000, value: 0.2, partial: true },
					],
					kind: 'series',
					aggregation: { index: 0, alias: 'A' },
				},
			],
			isDarkMode: false,
			timezone: UTC_TIMEZONE,
			panelMode: PanelMode.DASHBOARD_VIEW,
		}).getConfig().series?.[1] as ExtendedSeries;

		expect(config.partialTimestamps).toStrictEqual(new Set([61]));
	});

	it('stacks each secondary axis in its own mode, leaving the primary to the chart', () => {
		const config = buildBarChartConfig({
			panelId: 'p1',
			spec: {
				axes: axesOf({
					secondary: [
						secondaryAxisOf({
							id: 'lat',
							stack: DashboardtypesStackModeDTO.normal,
							series: ['A'],
						}),
						secondaryAxisOf({ id: 'err', series: ['B'] }),
					],
				}),
			} as DashboardtypesBarChartPanelSpecDTO,
			builderQueries: [],
			series: [],
			isDarkMode: false,
			timezone: UTC_TIMEZONE,
			panelMode: PanelMode.DASHBOARD_VIEW,
		});

		expect(config.getStackModes()).toStrictEqual({
			'y:lat': StackMode.Normal,
			'y:err': StackMode.None,
		});
	});
});
