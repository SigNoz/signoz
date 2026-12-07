import { Input } from '@signozhq/ui/input';
import {
	DashboardtypesAxisSideDTO,
	DashboardtypesHeatmapYScaleDTO,
	DashboardtypesStackModeDTO,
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
import { STACK_MODE_OPTIONS } from '../VisualizationSection/options';
import AxisFields from './AxisFields';
import AxisRangeField from './AxisRangeField';
import AxisScaleField from './AxisScaleField';
import AxisSideField from './AxisSideField';
import SecondaryAxesList from './SecondaryAxesList';
import {
	BUCKET_SCALE_HELP,
	BUCKET_SCALE_OPTIONS,
	LOG_SCALE_OPTIONS,
	SCALE_HELP,
} from './options';

type AxesSectionProps = SectionEditorProps<SectionKind.Axes> &
	Pick<
		SectionEditorContext,
		'valueColumnKeys' | 'metricUnit' | 'chartAppearance' | 'yAxisUnit'
	>;

/**
 * Edits the `axes` slice of a panel spec: soft Y-axis min/max bounds, the
 * linear/logarithmic scale toggle, the primary axis side and the secondary axes, or —
 * for the heatmap, which has no soft bounds — the bucket-axis distribution. Each
 * control is gated by its `controls` flag.
 */
function AxesSection({
	value,
	savedValue,
	controls,
	onChange,
	valueColumnKeys = [],
	metricUnit,
	yAxisUnit,
	chartAppearance,
}: AxesSectionProps): JSX.Element {
	const reset = createFieldResetter(value, savedValue, onChange);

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

	return (
		<>
			<ConfigField
				label="Y axis"
				{...reset('softMin', 'softMax', 'isLogScale', 'side', 'label')}
			>
				<AxisFields>
					{controls.secondary && (
						<ConfigInlineField label="Label">
							<Input
								testId="panel-editor-v2-axis-label"
								placeholder="Traffic"
								value={value?.label ?? ''}
								onChange={(event): void =>
									onChange({ ...value, label: event.target.value || undefined })
								}
							/>
						</ConfigInlineField>
					)}
					{controls.side && (
						<AxisSideField
							testId="panel-editor-v2-axis-side"
							value={value?.side}
							defaultSide={DashboardtypesAxisSideDTO.left}
							onChange={(side): void => onChange({ ...value, side })}
						/>
					)}
					{controls.minMax && (
						<AxisRangeField
							testIdPrefix="panel-editor-v2"
							value={value}
							onChange={(bounds): void => onChange({ ...value, ...bounds })}
						/>
					)}

					{controls.logScale && (
						<AxisScaleField
							testId="panel-editor-v2-log-scale"
							aria-label="Y-axis scale"
							value={value?.isLogScale ? 'log' : 'linear'}
							items={LOG_SCALE_OPTIONS}
							help={SCALE_HELP}
							onChange={(next): void =>
								onChange({ ...value, isLogScale: next === 'log' })
							}
						/>
					)}
				</AxisFields>
			</ConfigField>
			{controls.secondary && (
				<SecondaryAxesList
					axes={value?.secondary ?? []}
					valueColumnKeys={valueColumnKeys}
					panelAppearance={
						controls.secondaryAppearance ? (chartAppearance ?? {}) : undefined
					}
					stackModes={
						controls.secondaryStack
							? controls.secondaryPercentStack
								? STACK_MODE_OPTIONS
								: STACK_MODE_OPTIONS.filter(
										(item) => item.value !== DashboardtypesStackModeDTO.percent,
									)
							: undefined
					}
					primaryUnit={yAxisUnit}
					primaryLabel={value?.label}
					metricUnit={metricUnit}
					{...reset('secondary')}
					onChange={(secondary): void =>
						onChange({
							...value,
							secondary: secondary.length > 0 ? secondary : undefined,
						})
					}
				/>
			)}
		</>
	);
}

export default AxesSection;
