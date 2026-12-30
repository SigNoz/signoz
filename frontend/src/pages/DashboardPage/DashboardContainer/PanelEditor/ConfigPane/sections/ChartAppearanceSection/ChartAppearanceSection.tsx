import { useCallback, useMemo } from 'react';
import type {
	PanelChartAppearanceSlice,
	SectionEditorProps,
	SectionKind,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { hasOverride } from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/chartQueries';
import { getQueryOverride } from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/resolveSeriesAppearance';
import { noop } from 'lodash-es';

import type { SectionEditorContext } from '../../sectionContext';
import { createFieldResetter } from '../../utils/changes';
import ChartAppearanceFields from './ChartAppearanceFields';
import QueryAppearanceList from './QueryAppearanceList/QueryAppearanceList';

const NO_APPEARANCE: PanelChartAppearanceSlice = {};

/**
 * Edits the `chartAppearance` slice of a panel spec: the look every query draws with. With
 * several queries, or an only one that has overrides, it lists them instead, and each row
 * opens its own form.
 */
function ChartAppearanceSection({
	value,
	defaultValue,
	savedValue,
	controls,
	onChange,
	chartQueries = [],
	onEditQueryAppearance = noop,
	stepInterval,
	sizeColumnLabel,
	geoMapPlacement,
}: SectionEditorProps<SectionKind.ChartAppearance> &
	Pick<
		SectionEditorContext,
		| 'chartQueries'
		| 'onEditQueryAppearance'
		| 'stepInterval'
		| 'sizeColumnLabel'
		| 'geoMapPlacement'
	>): JSX.Element {
	const appearance = value ?? NO_APPEARANCE;
	const handleFieldsChange = useCallback(
		(fields: Partial<PanelChartAppearanceSlice>): void =>
			onChange({ ...value, ...fields }),
		[onChange, value],
	);
	const getFieldStatus = useMemo(
		() => createFieldResetter(value, savedValue, onChange),
		[value, savedValue, onChange],
	);
	const hasQueryList =
		chartQueries.length > 1 ||
		chartQueries.some((query) =>
			hasOverride(getQueryOverride(appearance, query)),
		);

	if (hasQueryList) {
		return (
			<QueryAppearanceList
				queries={chartQueries}
				appearance={appearance}
				onEdit={onEditQueryAppearance}
			/>
		);
	}

	return (
		<ChartAppearanceFields
			value={value}
			defaultValue={defaultValue}
			savedValue={savedValue}
			controls={controls}
			getFieldStatus={getFieldStatus}
			onChange={handleFieldsChange}
			stepInterval={stepInterval}
			sizeColumnLabel={sizeColumnLabel}
			geoMapPlacement={geoMapPlacement}
		/>
	);
}

export default ChartAppearanceSection;
