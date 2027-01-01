import {
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	type DashboardtypesPanelSpecDTO,
	type DashboardtypesSecondaryAxisDTO,
} from 'api/generated/services/sigNoz.schemas';

import {
	axesOf,
	secondaryAxisOf,
} from '../../../Panels/utils/axes/__tests__/fixtures';
import { pruneSecondaryAxes } from '../../../Panels/utils/axes/reconcileAxes';
import { describeRemovedAxes } from '../describeRemovedAxes';

/** A panel without queries, so saving removes every axis given. */
const describeSave = (
	secondary: DashboardtypesSecondaryAxisDTO[],
	thresholds: { axisId: string; unit?: string }[] = [],
): string | undefined => {
	const draft: DashboardtypesPanelSpecDTO = {
		display: { name: '' },
		queries: [],
		plugin: {
			kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
			spec: {
				formatting: { unit: 'reqps' },
				axes: axesOf({ secondary }),
				thresholds: thresholds.map((threshold) => ({
					value: 1,
					color: 'red',
					...threshold,
				})),
			},
		},
	};
	return describeRemovedAxes(draft, pruneSecondaryAxes(draft));
};

const latency = secondaryAxisOf({ id: 'lat', label: 'Latency' });

describe('describeRemovedAxes', () => {
	it('says nothing when no axis was removed', () => {
		expect(describeSave([], [{ axisId: '' }])).toBeUndefined();
	});

	it('names the removed axes, by position when unlabelled', () => {
		expect(describeSave([latency])).toBe(
			'Removed axis "Latency" because it has no series.',
		);
		expect(describeSave([latency, secondaryAxisOf({ id: 'err' })])).toBe(
			'Removed axes "Latency", "Secondary axis 2" because they have no series.',
		);
	});

	it('counts the thresholds moved and removed, leaving out those of other axes', () => {
		expect(
			describeSave(
				[latency],
				[
					{ axisId: '' },
					{ axisId: 'lat', unit: 'reqps' },
					{ axisId: 'lat', unit: 'reqps' },
					{ axisId: 'lat', unit: 'ms' },
				],
			),
		).toBe(
			'Removed axis "Latency" because it has no series. 2 thresholds moved to the primary axis. ' +
				"1 threshold removed because the unit doesn't match the primary axis.",
		);
	});
});
