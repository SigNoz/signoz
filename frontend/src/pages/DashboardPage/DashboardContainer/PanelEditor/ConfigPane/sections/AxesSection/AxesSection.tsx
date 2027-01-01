import { type ChangeEvent, useCallback } from 'react';
import { Input } from '@signozhq/ui/input';
import {
	DashboardtypesAxisSideDTO,
	DashboardtypesHeatmapYScaleDTO,
	type DashboardtypesSecondaryAxisDTO,
} from 'api/generated/services/sigNoz.schemas';
import type {
	SectionEditorProps,
	SectionKind,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import ConfigField from '../../controls/ConfigField/ConfigField';
import ConfigInlineField from '../../controls/ConfigInlineField/ConfigInlineField';
import ConfigTiles from '../../controls/ConfigTiles/ConfigTiles';
import type { SectionEditorContext } from '../../sectionContext';
import { createFieldResetter } from '../../utils/changes';
import AxisCardList from './AxisCardList';
import AxisFields from './AxisFields';
import AxisRangeField, { type AxisBounds } from './AxisRangeField';
import AxisScaleField from './AxisScaleField';
import AxisSideField from './AxisSideField';
import {
	BUCKET_SCALE_HELP,
	BUCKET_SCALE_OPTIONS,
	LOG_SCALE_OPTIONS,
	PRIMARY_FIELDS,
	PRIMARY_SIDE_ITEMS,
	SCALE_HELP,
} from './options';

type AxesSectionProps = SectionEditorProps<SectionKind.Axes> &
	Pick<SectionEditorContext, 'valueColumnKeys' | 'yAxisUnit' | 'onEditAxis'>;

/**
 * Edits the `axes` slice of a panel spec: soft Y-axis min/max bounds, the
 * linear/logarithmic scale toggle, the primary axis side and the secondary axes, or —
 * for the heatmap, which has no soft bounds — the bucket-axis distribution. Each
 * control is gated by its `controls` flag. Once the panel has a secondary axis, every
 * axis is a card edited in the axis pane.
 */
function AxesSection({
	value,
	savedValue,
	controls,
	onChange,
	valueColumnKeys = [],
	yAxisUnit,
	onEditAxis,
}: AxesSectionProps): JSX.Element {
	const reset = createFieldResetter(value, savedValue, onChange);
	const handleLabelChange = useCallback(
		(event: ChangeEvent<HTMLInputElement>): void =>
			onChange({ ...value, label: event.target.value || undefined }),
		[onChange, value],
	);
	const handleSideChange = useCallback(
		(side: DashboardtypesAxisSideDTO): void => onChange({ ...value, side }),
		[onChange, value],
	);
	const handleRangeChange = useCallback(
		(bounds: AxisBounds): void => onChange({ ...value, ...bounds }),
		[onChange, value],
	);
	const handleScaleChange = useCallback(
		(scale: 'linear' | 'log'): void =>
			onChange({ ...value, isLogScale: scale === 'log' }),
		[onChange, value],
	);
	const handleSecondaryChange = useCallback(
		(secondary: DashboardtypesSecondaryAxisDTO[]): void =>
			onChange({ ...value, secondary }),
		[onChange, value],
	);

	if (controls.y) {
		const scale = value?.y?.scale ?? DashboardtypesHeatmapYScaleDTO.auto;
		return (
			<ConfigField
				label="Y-axis scale"
				help={BUCKET_SCALE_HELP[scale]}
				{...reset('y')}
			>
				<ConfigTiles
					testId="panel-editor-v2-y-scale"
					aria-label="Y-axis scale"
					value={scale}
					items={BUCKET_SCALE_OPTIONS}
					onChange={(next): void =>
						onChange({ ...value, y: { ...value?.y, scale: next } })
					}
				/>
			</ConfigField>
		);
	}

	const secondary = value?.secondary ?? [];
	const hasCards = controls.secondary && secondary.length > 0;

	return (
		<>
			{!hasCards && (
				<ConfigField label="Y axis" {...reset(...PRIMARY_FIELDS)}>
					<AxisFields>
						{controls.side && (
							<ConfigInlineField label="Label">
								<Input
									testId="panel-editor-v2-axis-label"
									placeholder="Traffic"
									value={value?.label ?? ''}
									onChange={handleLabelChange}
								/>
							</ConfigInlineField>
						)}
						{controls.side && (
							<AxisSideField
								testId="panel-editor-v2-axis-side"
								value={value?.side}
								defaultSide={DashboardtypesAxisSideDTO.left}
								items={PRIMARY_SIDE_ITEMS}
								onChange={handleSideChange}
							/>
						)}
						{controls.minMax && (
							<AxisRangeField
								testIdPrefix="panel-editor-v2"
								value={value}
								onChange={handleRangeChange}
							/>
						)}

						{controls.logScale && (
							<AxisScaleField
								testId="panel-editor-v2-log-scale"
								aria-label="Y-axis scale"
								value={value?.isLogScale ? 'log' : 'linear'}
								items={LOG_SCALE_OPTIONS}
								help={SCALE_HELP}
								onChange={handleScaleChange}
							/>
						)}
					</AxisFields>
				</ConfigField>
			)}
			{controls.secondary && (
				<AxisCardList
					primary={value}
					primaryUnit={yAxisUnit}
					axes={secondary}
					valueColumnKeys={valueColumnKeys}
					{...(hasCards
						? reset('secondary', ...PRIMARY_FIELDS)
						: reset('secondary'))}
					onEditAxis={onEditAxis}
					onChange={handleSecondaryChange}
				/>
			)}
		</>
	);
}

export default AxesSection;
