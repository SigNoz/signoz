import { sections as areaSections } from 'pages/DashboardPage/DashboardContainer/Panels/kinds/AreaChartPanel/sections';
import { SectionKind } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import { primaryAxisSections } from '../utils';

describe('primaryAxisSections', () => {
	it('keeps only stacking of the Visualization controls', () => {
		expect(primaryAxisSections(areaSections)[0]).toStrictEqual({
			kind: SectionKind.Visualization,
			controls: {
				switchPanelKind: false,
				stacking: undefined,
				stackMode: true,
			},
		});
	});

	it('leaves out the sections that are not about an axis', () => {
		expect(
			primaryAxisSections(areaSections).map(({ kind }) => kind),
		).toStrictEqual([
			SectionKind.Visualization,
			SectionKind.Formatting,
			SectionKind.Axes,
		]);
	});
});
