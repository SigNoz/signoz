import {
	type DashboardtypesAreaChartAppearanceDTO,
	DashboardtypesAreaFillModeDTO,
	DashboardtypesLineInterpolationDTO,
	DashboardtypesLineStyleDTO,
} from 'api/generated/services/sigNoz.schemas';

import { resolveSeriesAppearance } from '../resolveSeriesAppearance';

const appearance: DashboardtypesAreaChartAppearanceDTO = {
	lineStyle: DashboardtypesLineStyleDTO.solid,
	lineInterpolation: DashboardtypesLineInterpolationDTO.spline,
	showPoints: true,
	fillOpacity: 0.4,
	queries: {
		A: { lineStyle: DashboardtypesLineStyleDTO.dashed },
		'A.count()': { fillMode: DashboardtypesAreaFillModeDTO.gradient },
		B: {
			showPoints: false,
			fillOpacity: 0,
			lineInterpolation: DashboardtypesLineInterpolationDTO.linear,
			spanGaps: { fillOnlyBelow: true, fillLessThan: '5m' },
		},
		C: { showPoints: null, fillOpacity: null },
	},
};

describe('resolveSeriesAppearance', () => {
	it('falls back from the column key to the query name', () => {
		expect(
			resolveSeriesAppearance({
				appearance,
				queryName: 'A',
				columnKey: 'A.p99(duration_nano)',
			}).lineStyle,
		).toBe(DashboardtypesLineStyleDTO.dashed);
	});

	it('uses the column key entry alone when there is one', () => {
		expect(
			resolveSeriesAppearance({
				appearance,
				queryName: 'A',
				columnKey: 'A.count()',
			}),
		).toMatchObject({
			fillMode: DashboardtypesAreaFillModeDTO.gradient,
			lineStyle: DashboardtypesLineStyleDTO.solid,
		});
	});

	it('keeps false and 0, and inherits the panel for null', () => {
		expect(
			resolveSeriesAppearance({ appearance, queryName: 'B', columnKey: 'B' }),
		).toMatchObject({ showPoints: false, fillOpacity: 0 });
		expect(
			resolveSeriesAppearance({ appearance, queryName: 'C', columnKey: 'C' }),
		).toMatchObject({ showPoints: true, fillOpacity: 0.4 });
	});

	it('holds a stacked series to the panel curve and gaps', () => {
		const resolved = resolveSeriesAppearance({
			appearance,
			queryName: 'B',
			columnKey: 'B',
			isStacked: true,
		});

		expect(resolved).toMatchObject({
			lineInterpolation: DashboardtypesLineInterpolationDTO.spline,
			showPoints: false,
		});
		expect(resolved.spanGaps).toBeUndefined();
	});
});
