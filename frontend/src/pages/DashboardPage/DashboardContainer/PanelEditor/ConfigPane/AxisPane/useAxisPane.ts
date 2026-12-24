import { useCallback, useState } from 'react';
import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import { SectionKind } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { PRIMARY_AXIS_ID } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/constants';

import { SECTION_REGISTRY } from '../sectionRegistry';
import type { UseAxisPaneArgs, UseAxisPaneReturn } from './types';
import { restoreAxis } from './utils';

/**
 * Which axis the config pane is editing. Edits stream into the spec so the preview
 * follows them; discarding puts back the spec the axis was opened on, which for a new
 * axis is the one before it was added.
 */
export function useAxisPane({
	spec,
	onChangeSpec,
}: UseAxisPaneArgs): UseAxisPaneReturn {
	const [editing, setEditing] = useState<{
		axisId: string;
		openedSpec: DashboardtypesPanelSpecDTO;
	} | null>(null);

	// "Add axis" opens the axis in the same event that adds it, so `spec` here is still
	// the one without it.
	const openAxis = useCallback(
		(axisId: string): void => setEditing({ axisId, openedSpec: spec }),
		[spec],
	);

	const saveAxis = useCallback((): void => setEditing(null), []);

	const discardAxis = useCallback((): void => {
		if (editing) {
			onChangeSpec(restoreAxis(spec, editing.openedSpec, editing.axisId));
		}
		setEditing(null);
	}, [editing, spec, onChangeSpec]);

	const secondary =
		SECTION_REGISTRY[SectionKind.Axes]?.get(spec)?.secondary ?? [];
	const isAxisPresent =
		editing?.axisId === PRIMARY_AXIS_ID
			? secondary.length > 0
			: secondary.some((axis) => axis.id === editing?.axisId);

	return {
		axisId: editing && isAxisPresent ? editing.axisId : null,
		openAxis,
		saveAxis,
		discardAxis,
	};
}
