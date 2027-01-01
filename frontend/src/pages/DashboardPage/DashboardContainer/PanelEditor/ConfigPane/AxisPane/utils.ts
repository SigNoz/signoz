import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import {
	type SectionConfig,
	SectionKind,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { PRIMARY_AXIS_ID } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/constants';

import { resolveSectionEditor, SECTION_REGISTRY } from '../sectionRegistry';
import { isDifferent } from '../utils/changes';

/**
 * The sections that hold the primary axis: the panel's own, minus the Visualization
 * controls that aren't about an axis and the axis list.
 */
export function primaryAxisSections(
	sections: SectionConfig[],
): SectionConfig[] {
	return sections.flatMap((config): SectionConfig[] => {
		switch (config.kind) {
			case SectionKind.Visualization: {
				const { stacking, stackMode } = config.controls;
				return stacking || stackMode
					? [
							{
								kind: config.kind,
								controls: { switchPanelKind: false, stacking, stackMode },
							},
						]
					: [];
			}
			case SectionKind.Formatting:
				return [config];
			case SectionKind.Axes:
				return [
					{ kind: config.kind, controls: { ...config.controls, secondary: false } },
				];
			default:
				return [];
		}
	});
}

const PRIMARY_AXIS_KINDS = [
	SectionKind.Visualization,
	SectionKind.Formatting,
	SectionKind.Axes,
];

/** Puts back the slices of `kinds` as they were in `openedSpec`, leaving the rest of `spec`. */
export function restoreSections(
	spec: DashboardtypesPanelSpecDTO,
	openedSpec: DashboardtypesPanelSpecDTO,
	kinds: SectionKind[],
): DashboardtypesPanelSpecDTO {
	return kinds.reduce((next, kind) => {
		const editor = resolveSectionEditor(kind);
		if (!editor || editor.get(spec) === editor.get(openedSpec)) {
			return next;
		}
		return editor.update(next, editor.get(openedSpec));
	}, spec);
}

/** Puts back what the axis pane edits as it was in `openedSpec`, leaving the rest of `spec`. */
export function restoreAxis(
	spec: DashboardtypesPanelSpecDTO,
	openedSpec: DashboardtypesPanelSpecDTO,
	axisId: string,
): DashboardtypesPanelSpecDTO {
	return restoreSections(
		spec,
		openedSpec,
		axisId === PRIMARY_AXIS_ID ? PRIMARY_AXIS_KINDS : [SectionKind.Axes],
	);
}

/** Whether the axis reads differently from how it did in `openedSpec`. */
export function isAxisChanged(
	spec: DashboardtypesPanelSpecDTO,
	openedSpec: DashboardtypesPanelSpecDTO,
	axisId: string,
): boolean {
	if (axisId === PRIMARY_AXIS_ID) {
		return isDifferent(spec, restoreAxis(spec, openedSpec, axisId));
	}
	const [currentAxis, openedAxis] = [spec, openedSpec].map((panelSpec) =>
		SECTION_REGISTRY[SectionKind.Axes]
			?.get(panelSpec)
			?.secondary?.find((axis) => axis.id === axisId),
	);
	return isDifferent(currentAxis, openedAxis);
}
