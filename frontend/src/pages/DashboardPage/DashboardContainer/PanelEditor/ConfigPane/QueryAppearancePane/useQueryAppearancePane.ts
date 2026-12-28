import { useCallback, useState } from 'react';
import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import { SectionKind } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import { restoreSections } from '../AxisPane/utils';
import { getChartQueryViews } from '../sections/ChartAppearanceSection/chartQueryViews';
import type {
	UseQueryAppearancePaneArgs,
	UseQueryAppearancePaneReturn,
} from './types';

/**
 * Which query's chart appearance the config pane is editing. Edits stream into the spec so
 * the preview follows them; discarding puts back the appearance it was opened on.
 */
export function useQueryAppearancePane({
	spec,
	sections,
	legendSeries,
	onChangeSpec,
}: UseQueryAppearancePaneArgs): UseQueryAppearancePaneReturn {
	const [editing, setEditing] = useState<{
		columnKey: string;
		openedSpec: DashboardtypesPanelSpecDTO;
	} | null>(null);

	const openQuery = useCallback(
		(columnKey: string): void => setEditing({ columnKey, openedSpec: spec }),
		[spec],
	);

	const saveQuery = useCallback((): void => setEditing(null), []);

	const discardQuery = useCallback((): void => {
		if (editing) {
			onChangeSpec(
				restoreSections(spec, editing.openedSpec, [SectionKind.ChartAppearance]),
			);
		}
		setEditing(null);
	}, [editing, spec, onChangeSpec]);

	const config = sections.find(
		(section) => section.kind === SectionKind.ChartAppearance,
	);
	const query =
		editing && config?.kind === SectionKind.ChartAppearance
			? getChartQueryViews({
					spec,
					controls: config.controls.queries,
					legendSeries,
				}).find(({ columnKey }) => columnKey === editing.columnKey)
			: undefined;

	return { query: query ?? null, openQuery, saveQuery, discardQuery };
}
