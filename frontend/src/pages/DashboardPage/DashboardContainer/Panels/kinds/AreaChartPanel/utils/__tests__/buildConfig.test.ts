import {
	DashboardtypesLineInterpolationDTO,
	DashboardtypesLineStyleDTO,
	DashboardtypesStackModeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { UTC_TIMEZONE } from 'components/CustomTimePicker/timezoneUtils';
import { LineInterpolation, LineStyle } from 'lib/uPlotV2/config/types';
import { PanelMode } from 'lib/visualization/panels/types';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';

import {
	axesOf,
	secondaryAxisOf,
} from '../../../../utils/axes/__tests__/fixtures';
import { buildAreaChartConfig } from '../buildConfig';

const seriesOf = (queryName: string): PanelSeries => ({
	queryName,
	legend: queryName,
	labels: {},
	values: [
		{ timestamp: 1000, value: 1 },
		{ timestamp: 61000, value: 2 },
	],
	kind: 'series',
	aggregation: { index: 0, alias: queryName },
});

describe('buildAreaChartConfig query appearance', () => {
	it('keeps the panel curve on the axis that stacks and the query curve elsewhere', () => {
		const stepped = {
			lineInterpolation: DashboardtypesLineInterpolationDTO.step_after,
			lineStyle: DashboardtypesLineStyleDTO.dashed,
		};
		const config = buildAreaChartConfig({
			panelId: 'p1',
			spec: {
				visualization: { stack: DashboardtypesStackModeDTO.normal },
				axes: axesOf({
					secondary: [secondaryAxisOf({ id: 'lat', series: ['B'] })],
				}),
				chartAppearance: { queries: { A: stepped, B: stepped } },
			},
			builderQueries: [],
			series: ['A', 'B'].map(seriesOf),
			isDarkMode: false,
			timezone: UTC_TIMEZONE,
			panelMode: PanelMode.DASHBOARD_VIEW,
		});

		expect(config.series.map(({ props }) => props)).toMatchObject([
			{
				lineInterpolation: LineInterpolation.Spline,
				lineStyle: LineStyle.Dashed,
			},
			{
				lineInterpolation: LineInterpolation.StepAfter,
				lineStyle: LineStyle.Dashed,
			},
		]);
	});
});
