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
