import {
	type SectionConfig,
	SectionKind,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

export function isNewSection(config: SectionConfig): boolean {
	switch (config.kind) {
		case SectionKind.Axes:
			return !!config.controls.secondary;
		case SectionKind.ChartAppearance:
			return !!config.controls.queries;
		default:
			return false;
	}
}
