import {
	type DashboardtypesAxisThresholdDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	type DashboardtypesPanelSpecDTO,
} from 'api/generated/services/sigNoz.schemas';
import {
	axesOf,
	secondaryAxisOf,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/__tests__/fixtures';

import { SectionKind } from '../../../Panels/types/sections';
import { SECTION_REGISTRY } from '../sectionRegistry';

const specWithSecondary = (ids: string[]): DashboardtypesPanelSpecDTO => ({
	display: { name: '' },
	queries: [],
	plugin: {
		kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
		spec: {
			axes: axesOf({ secondary: ids.map((id) => secondaryAxisOf({ id })) }),
		},
	},
});

describe('SECTION_REGISTRY thresholds', () => {
	it('moves a threshold written onto a removed axis to the primary axis', () => {
		const staleDraft: DashboardtypesAxisThresholdDTO[] = [
			{ value: 1, color: 'red', axisId: 'lat' },
		];

		const next = SECTION_REGISTRY[SectionKind.Thresholds]?.update(
			specWithSecondary([]),
			staleDraft,
		);

		expect(next).toMatchObject({
			plugin: {
				spec: { thresholds: [{ value: 1, color: 'red', axisId: '' }] },
			},
		});
	});
});

describe('SECTION_REGISTRY axes', () => {
	it("drops a removed axis's threshold when its unit doesn't convert to the panel's", () => {
		const spec: DashboardtypesPanelSpecDTO = {
			...specWithSecondary([]),
			plugin: {
				kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
				spec: {
					formatting: { unit: 'reqps' },
					axes: axesOf({ secondary: [secondaryAxisOf({ id: 'lat', unit: 'ms' })] }),
					thresholds: [
						{ value: 500, color: 'red', axisId: 'lat' },
						{ value: 9, color: 'red', axisId: '' },
					],
				},
			},
		};

		const next = SECTION_REGISTRY[SectionKind.Axes]?.update(
			spec,
			axesOf({ secondary: [] }),
		);

		expect(next).toMatchObject({
			plugin: { spec: { thresholds: [{ value: 9, axisId: '' }] } },
		});
	});
});
