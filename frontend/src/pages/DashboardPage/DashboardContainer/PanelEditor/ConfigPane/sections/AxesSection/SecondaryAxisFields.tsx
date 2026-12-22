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
import {
	type PanelChartAppearanceSlice,
	SECTION_METADATA,
	SectionKind,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import ConfigField from '../../controls/ConfigField/ConfigField';
import ConfigInlineField from '../../controls/ConfigInlineField/ConfigInlineField';
import ConfigMultiSelect from '../../controls/ConfigMultiSelect/ConfigMultiSelect';
import ConfigTiles, {
	type ConfigTileItem,
} from '../../controls/ConfigTiles/ConfigTiles';
import SettingsSection from '../../SettingsSection/SettingsSection';
import {
	LINE_INTERPOLATION_HELP,
	LINE_INTERPOLATION_OPTIONS,
	LINE_STYLE_OPTIONS,
} from '../ChartAppearanceSection/options';
import DecimalsField from '../FormattingSection/DecimalsField';
import { DEFAULT_DECIMAL_PRECISION } from '../FormattingSection/options';
import { STACK_MODE_HELP } from '../VisualizationSection/options';
import AxisFields from './AxisFields';
import AxisRangeField from './AxisRangeField';
import AxisScaleField from './AxisScaleField';
import AxisSideField from './AxisSideField';
import {
	LOG_SCALE_OPTIONS,
	NO_SERIES_HINT,
	NO_SERIES_KEYS_HINT,
	SCALE_HELP,
} from './options';

import styles from './AxesSection.module.scss';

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
	/** The panel's decimals, which the axis follows until it has its own. */
	panelDecimals?: DashboardtypesPrecisionOptionDTO;
	metricUnit?: string;
	onChange: (next: DashboardtypesSecondaryAxisDTO) => void;
}

/**
 * One secondary axis's fields, under the same sections the panel itself has: the series
 * it draws, then their layout, formatting, the axis and the line look.
 */
function SecondaryAxisFields({
	index,
	axis,
	seriesKeys,
	hasKnownKeys,
	panelAppearance,
	stackModes,
	panelDecimals = DEFAULT_DECIMAL_PRECISION,
	metricUnit,
	onChange,
}: SecondaryAxisFieldsProps): JSX.Element {
	const testId = `secondary-axis-${index}`;
	const series = axis.series ?? [];
	const appearance = axis.chartAppearance;
	const lineStyle = appearance?.lineStyle ?? panelAppearance?.lineStyle;
	const lineInterpolation =
		appearance?.lineInterpolation ?? panelAppearance?.lineInterpolation;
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
		<div data-testid={testId}>
			<div className={styles.seriesField}>
				<ConfigField
					label="Series"
					help={
						!hasKnownKeys
							? NO_SERIES_KEYS_HINT
							: series.length === 0
								? NO_SERIES_HINT
								: undefined
					}
				>
					<ConfigMultiSelect
						testId={`${testId}-series`}
						value={series}
						placeholder="Pick series"
						items={seriesKeys.map((key) => ({ value: key, label: key }))}
						onChange={(next): void => onChange({ ...axis, series: next })}
					/>
				</ConfigField>
			</div>

			{stackModes && (
				<SettingsSection
					defaultOpen
					title={SECTION_METADATA[SectionKind.Visualization].title}
				>
					<ConfigField label="Series layout" help={STACK_MODE_HELP[stack]}>
						<ConfigTiles
							testId={`${testId}-stack`}
							aria-label={`Secondary axis ${index + 1} series layout`}
							value={stack}
							items={stackModes}
							onChange={(next): void => onChange({ ...axis, stack: next })}
						/>
					</ConfigField>
				</SettingsSection>
			)}

			<SettingsSection
				defaultOpen
				title={SECTION_METADATA[SectionKind.Formatting].title}
			>
				<ConfigField label="Unit">
					<YAxisUnitSelector
						data-testid={`${testId}-unit`}
						placeholder="Select unit"
						source={YAxisSource.DASHBOARDS}
						value={axis.unit}
						initialValue={metricUnit}
						containerClassName={styles.unitSelector}
						onChange={(unit): void => onChange({ ...axis, unit })}
					/>
				</ConfigField>
				<DecimalsField
					testId={`${testId}-decimals`}
					value={axis.decimalPrecision ?? panelDecimals}
					unit={axis.unit}
					onChange={(next): void =>
						onChange({
							...axis,
							decimalPrecision: next === panelDecimals ? undefined : next,
						})
					}
				/>
			</SettingsSection>

			<SettingsSection
				defaultOpen
				title={SECTION_METADATA[SectionKind.Axes].title}
			>
				<ConfigField label="Y axis">
					<AxisFields>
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
						<AxisScaleField
							testId={`${testId}-log-scale`}
							aria-label={`Secondary axis ${index + 1} scale`}
							value={axis.isLogScale ? 'log' : 'linear'}
							items={LOG_SCALE_OPTIONS}
							help={SCALE_HELP}
							onChange={(next): void =>
								onChange({ ...axis, isLogScale: next === 'log' })
							}
						/>
					</AxisFields>
				</ConfigField>
			</SettingsSection>

			{panelAppearance && (
				<SettingsSection
					defaultOpen
					title={SECTION_METADATA[SectionKind.ChartAppearance].title}
				>
					<ConfigField label="Line">
						<ConfigTiles
							testId={`${testId}-line-style`}
							aria-label={`Secondary axis ${index + 1} line style`}
							value={lineStyle}
							items={LINE_STYLE_OPTIONS}
							onChange={(next): void => setAppearance('lineStyle', next)}
						/>
					</ConfigField>
					<ConfigField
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
				</SettingsSection>
			)}
		</div>
	);
}

export default SecondaryAxisFields;
