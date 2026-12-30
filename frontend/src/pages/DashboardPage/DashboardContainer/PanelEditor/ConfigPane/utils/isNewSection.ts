import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import {
	type SectionConfig,
	SectionKind,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { listChartQueries } from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/chartQueries';

/** Whether the section offers something new for this panel. */
export function isNewSection(
	config: SectionConfig,
	spec: DashboardtypesPanelSpecDTO,
): boolean {
	switch (config.kind) {
		case SectionKind.Axes:
			return !!config.controls.secondary;
		case SectionKind.ChartAppearance:
			// One query on its own has nothing to be styled apart from.
			return (
				!!config.controls.queries && listChartQueries(spec.queries ?? []).length > 1
			);
		default:
			return false;
	}
}
