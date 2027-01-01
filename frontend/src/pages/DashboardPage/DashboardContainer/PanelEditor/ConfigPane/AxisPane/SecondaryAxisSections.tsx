import { useCallback } from 'react';
import type { DashboardtypesSecondaryAxisDTO } from 'api/generated/services/sigNoz.schemas';
import {
	type SectionConfig,
	SectionKind,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { getTableColumnKeys } from 'pages/DashboardPage/DashboardContainer/Panels/utils/getTableColumnKeys';

import { SECTION_REGISTRY } from '../sectionRegistry';
import { listPrimarySeries } from '../sections/AxesSection/secondaryAxes';
import SecondaryAxisFields from '../sections/AxesSection/SecondaryAxisFields';
import { STACK_MODE_OPTIONS } from '../sections/VisualizationSection/options';
import type { SectionSlotProps } from '../SectionSlot/SectionSlot';

interface SecondaryAxisSectionsProps {
	/** Position of the axis in `axes.secondary`. */
	index: number;
	/** The kind's declared sections, whose Axes controls gate the fields. */
	sections: SectionConfig[];
	slotProps: Pick<SectionSlotProps, 'spec' | 'onChangeSpec' | 'metricUnit'>;
}

/** Binds one `axes.secondary` entry's fields to the panel spec. */
function SecondaryAxisSections({
	index,
	sections,
	slotProps: { spec, onChangeSpec, metricUnit },
}: SecondaryAxisSectionsProps): JSX.Element | null {
	const editor = SECTION_REGISTRY[SectionKind.Axes];
	const config = sections.find((section) => section.kind === SectionKind.Axes);
	const updateAxis = useCallback(
		(next: DashboardtypesSecondaryAxisDTO): void => {
			const axes = editor?.get(spec);
			if (editor && axes?.secondary) {
				onChangeSpec(
					editor.update(spec, {
						...axes,
						secondary: axes.secondary.map((axis, i) => (i === index ? next : axis)),
					}),
				);
			}
		},
		[editor, spec, index, onChangeSpec],
	);
	if (!editor || config?.kind !== SectionKind.Axes) {
		return null;
	}

	const { secondaryStackModes } = config.controls;
	const secondary = editor.get(spec)?.secondary ?? [];
	const valueColumnKeys = getTableColumnKeys(spec.queries ?? []);
	// A disabled query's binding is still offered: the picker drops what it doesn't list.
	const offeredKeys = new Set([...valueColumnKeys, ...secondary[index].series]);
	const boundElsewhere = new Set(
		secondary.flatMap((axis, i) => (i === index ? [] : axis.series)),
	);
	const primarySeries = listPrimarySeries(valueColumnKeys, secondary);
	const stackModes =
		secondaryStackModes &&
		STACK_MODE_OPTIONS.filter(({ value }) => secondaryStackModes.includes(value));

	return (
		<SecondaryAxisFields
			index={index}
			axis={secondary[index]}
			seriesKeys={[...offeredKeys].filter((key) => !boundElsewhere.has(key))}
			lastPrimaryKey={primarySeries.length === 1 ? primarySeries[0] : undefined}
			hasKnownKeys={valueColumnKeys.length > 0}
			stackModes={stackModes}
			panelDecimals={
				SECTION_REGISTRY[SectionKind.Formatting]?.get(spec)?.decimalPrecision
			}
			metricUnit={metricUnit}
			onChange={updateAxis}
		/>
	);
}

export default SecondaryAxisSections;
