import { useCallback, useState } from 'react';
import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import { SectionKind } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import { restoreSections } from '../AxisPane/utils';
import { DEFAULT_APPEARANCE_KEY } from '../sections/ChartAppearanceSection/constants';
import { getChartQueryViews } from '../sections/ChartAppearanceSection/chartQueryViews';
import type {
	UseQueryAppearancePaneArgs,
	UseQueryAppearancePaneReturn,
} from './types';

/**
 * Which query's chart appearance, or all of theirs, the config pane is editing. Edits stream into the spec so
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
	const queryControls =
		config?.kind === SectionKind.ChartAppearance
			? config.controls.queries
			: undefined;
	const query =
		editing &&
		getChartQueryViews({ spec, controls: queryControls, legendSeries }).find(
			({ columnKey }) => columnKey === editing.columnKey,
		);

	return {
		query: query ?? null,
		isDefaultAppearance:
			Boolean(queryControls) && editing?.columnKey === DEFAULT_APPEARANCE_KEY,
		openQuery,
		saveQuery,
		discardQuery,
	};
}
