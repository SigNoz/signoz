import { sections as areaSections } from 'pages/DashboardPage/DashboardContainer/Panels/kinds/AreaChartPanel/sections';
import { sections as barSections } from 'pages/DashboardPage/DashboardContainer/Panels/kinds/BarChartPanel/sections';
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

	it('has no Chart appearance for a kind without line settings', () => {
		expect(
			primaryAxisSections(barSections).map(({ kind }) => kind),
		).toStrictEqual([
			SectionKind.Visualization,
			SectionKind.Formatting,
			SectionKind.Axes,
		]);
	});
});
