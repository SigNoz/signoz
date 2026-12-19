import { Input } from '@signozhq/ui/input';
import {
	type DashboardtypesLineInterpolationDTO,
	type DashboardtypesLineStyleDTO,
	type DashboardtypesPrecisionOptionDTO,
	type DashboardtypesSecondaryAxisDTO,
	DashboardtypesSecondaryAxisSideDTO,
	DashboardtypesStackModeDTO,
} from 'api/generated/services/sigNoz.schemas';
import YAxisUnitSelector from 'components/YAxisUnitSelector';
import { YAxisSource } from 'components/YAxisUnitSelector/types';
import type { PanelChartAppearanceSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import ConfigField from '../../controls/ConfigField/ConfigField';
import ConfigInlineField from '../../controls/ConfigInlineField/ConfigInlineField';
import ConfigMultiSelect from '../../controls/ConfigMultiSelect/ConfigMultiSelect';
import ConfigTiles, {
	type ConfigTileItem,
} from '../../controls/ConfigTiles/ConfigTiles';
import {
	LINE_INTERPOLATION_HELP,
	LINE_INTERPOLATION_OPTIONS,
	LINE_STYLE_OPTIONS,
} from '../ChartAppearanceSection/options';
import { DECIMAL_OPTIONS } from '../FormattingSection/options';
import { STACK_MODE_HELP } from '../VisualizationSection/options';
import AxisFields from './AxisFields';
import AxisRangeField from './AxisRangeField';
import AxisSideField from './AxisSideField';
import {
	INHERIT_DECIMALS,
	LOG_SCALE_OPTIONS,
	NO_SERIES_HINT,
	NO_SERIES_KEYS_HINT,
	SCALE_HELP,
} from './options';
import SecondaryAxisPreview from './SecondaryAxisPreview';

import styles from './AxesSection.module.scss';

type DecimalsTile = DashboardtypesPrecisionOptionDTO | typeof INHERIT_DECIMALS;

const DECIMALS_TILES: ConfigTileItem<DecimalsTile>[] = [
	{ value: INHERIT_DECIMALS, label: 'Panel' },
	...DECIMAL_OPTIONS,
];

interface SecondaryAxisFieldsProps {
	index: number;
	axis: DashboardtypesSecondaryAxisDTO;
	/** Column keys this axis may take: the panel's value columns not on another axis. */
	seriesKeys: string[];
	/** Whether the panel's queries can name their columns before a run. */
	hasKnownKeys: boolean;
	/** The panel's line settings, shown where the axis has no override; unset hides the fields. */
	panelAppearance?: PanelChartAppearanceSlice;
	/** The stack modes the kind offers its secondary axes; unset hides the field. */
	stackModes?: ConfigTileItem<DashboardtypesStackModeDTO>[];
	metricUnit?: string;
	onChange: (next: DashboardtypesSecondaryAxisDTO) => void;
}

/**
 * One secondary axis's edit fields under a sketch of the result: the series it draws
 * and how they are named, the axis itself, and how the series are drawn on it.
 */
function SecondaryAxisFields({
	index,
	axis,
	seriesKeys,
	hasKnownKeys,
	panelAppearance,
	stackModes,
	metricUnit,
	onChange,
}: SecondaryAxisFieldsProps): JSX.Element {
	const testId = `secondary-axis-${index}`;
	const series = axis.series ?? [];
	const appearance = axis.chartAppearance;
	const lineStyle = appearance?.lineStyle ?? panelAppearance?.lineStyle;
	const lineInterpolation =
		appearance?.lineInterpolation ?? panelAppearance?.lineInterpolation;
	const scale = axis.isLogScale ? 'log' : 'linear';
	const stack = axis.stack ?? DashboardtypesStackModeDTO.none;

	// An override equal to the panel's own value is no override: the field inherits again.
	const setAppearance = (
		field: 'lineStyle' | 'lineInterpolation',
		next: DashboardtypesLineStyleDTO | DashboardtypesLineInterpolationDTO,
	): void => {
		const rest = { ...appearance };
		delete rest[field];
		const chartAppearance =
			next === panelAppearance?.[field] ? rest : { ...rest, [field]: next };
		onChange({
			...axis,
			chartAppearance:
				Object.keys(chartAppearance).length > 0 ? chartAppearance : undefined,
		});
	};

	return (
		<div className={styles.fields} data-testid={testId}>
			<SecondaryAxisPreview
				axis={axis}
				panelAppearance={panelAppearance}
				isStackable={stackModes !== undefined}
			/>

			<ConfigField label="Data">
				<AxisFields>
					<ConfigInlineField
						label="Series"
						help={
							!hasKnownKeys
								? NO_SERIES_KEYS_HINT
								: series.length === 0
									? NO_SERIES_HINT
									: undefined
						}
						helpTestId={`${testId}-series-hint`}
					>
						<ConfigMultiSelect
							testId={`${testId}-series`}
							value={series}
							placeholder="Pick series"
							items={seriesKeys.map((key) => ({ value: key, label: key }))}
							onChange={(next): void => onChange({ ...axis, series: next })}
						/>
					</ConfigInlineField>
					<ConfigInlineField label="Label">
						<Input
							testId={`${testId}-label`}
							placeholder="Latency"
							value={axis.label ?? ''}
							onChange={(event): void =>
								onChange({ ...axis, label: event.target.value || undefined })
							}
						/>
					</ConfigInlineField>
					<ConfigInlineField label="Unit">
						<YAxisUnitSelector
							data-testid={`${testId}-unit`}
							placeholder="Select unit"
							source={YAxisSource.DASHBOARDS}
							value={axis.unit}
							initialValue={metricUnit}
							containerClassName={styles.unitSelector}
							onChange={(unit): void => onChange({ ...axis, unit })}
						/>
					</ConfigInlineField>
				</AxisFields>
			</ConfigField>

			<ConfigField label="Axis">
				<AxisFields>
					<AxisSideField
						testId={`${testId}-side`}
						value={axis.side}
						defaultSide={DashboardtypesSecondaryAxisSideDTO.right}
						onChange={(side): void => onChange({ ...axis, side })}
					/>
					<AxisRangeField
						testIdPrefix={testId}
						value={axis}
						onChange={(bounds): void => onChange({ ...axis, ...bounds })}
					/>
					<ConfigField plain label="Scale" help={SCALE_HELP[scale]}>
						<ConfigTiles
							testId={`${testId}-log-scale`}
							aria-label={`Secondary axis ${index + 1} scale`}
							value={scale}
							items={LOG_SCALE_OPTIONS}
							onChange={(next): void =>
								onChange({ ...axis, isLogScale: next === 'log' })
							}
						/>
					</ConfigField>
					<ConfigInlineField label="Decimals">
						<ConfigTiles
							compact
							testId={`${testId}-decimals`}
							aria-label={`Secondary axis ${index + 1} decimal places`}
							value={axis.decimalPrecision ?? INHERIT_DECIMALS}
							items={DECIMALS_TILES}
							onChange={(next): void =>
								onChange({
									...axis,
									decimalPrecision: next === INHERIT_DECIMALS ? undefined : next,
								})
							}
						/>
					</ConfigInlineField>
				</AxisFields>
			</ConfigField>

			{(stackModes || panelAppearance) && (
				<ConfigField label="Drawing">
					<AxisFields>
						{stackModes && (
							<ConfigField plain label="Series layout" help={STACK_MODE_HELP[stack]}>
								<ConfigTiles
									testId={`${testId}-stack`}
									aria-label={`Secondary axis ${index + 1} series layout`}
									value={stack}
									items={stackModes}
									onChange={(next): void => onChange({ ...axis, stack: next })}
								/>
							</ConfigField>
						)}
						{panelAppearance && (
							<>
								<ConfigField plain label="Line">
									<ConfigTiles
										testId={`${testId}-line-style`}
										aria-label={`Secondary axis ${index + 1} line style`}
										value={lineStyle}
										items={LINE_STYLE_OPTIONS}
										onChange={(next): void => setAppearance('lineStyle', next)}
									/>
								</ConfigField>
								<ConfigField
									plain
									label="How points connect"
									help={lineInterpolation && LINE_INTERPOLATION_HELP[lineInterpolation]}
								>
									<ConfigTiles
										testId={`${testId}-line-interpolation`}
										aria-label={`Secondary axis ${index + 1}: how points connect`}
										value={lineInterpolation}
										items={LINE_INTERPOLATION_OPTIONS}
										onChange={(next): void => setAppearance('lineInterpolation', next)}
									/>
								</ConfigField>
							</>
						)}
					</AxisFields>
				</ConfigField>
			)}
		</div>
	);
}

export default SecondaryAxisFields;
