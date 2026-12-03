import type {
	DashboardtypesLineInterpolationDTO,
	DashboardtypesLineStyleDTO,
	DashboardtypesSecondaryAxisDTO,
} from 'api/generated/services/sigNoz.schemas';
import YAxisUnitSelector from 'components/YAxisUnitSelector';
import { YAxisSource } from 'components/YAxisUnitSelector/types';
import type { PanelChartAppearanceSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import ConfigField from '../../controls/ConfigField/ConfigField';
import ConfigInlineField from '../../controls/ConfigInlineField/ConfigInlineField';
import ConfigMultiSelect from '../../controls/ConfigMultiSelect/ConfigMultiSelect';
import ConfigTiles from '../../controls/ConfigTiles/ConfigTiles';
import {
	LINE_INTERPOLATION_HELP,
	LINE_INTERPOLATION_OPTIONS,
	LINE_STYLE_OPTIONS,
} from '../ChartAppearanceSection/options';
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
	metricUnit?: string;
	onChange: (next: DashboardtypesSecondaryAxisDTO) => void;
}

/** One secondary axis's edit fields: unit, side, bounds, scale, its series and its line look. */
function SecondaryAxisFields({
	index,
	axis,
	seriesKeys,
	hasKnownKeys,
	panelAppearance,
	metricUnit,
	onChange,
}: SecondaryAxisFieldsProps): JSX.Element {
	const testId = `secondary-axis-${index}`;
	const series = axis.series ?? [];
	const appearance = axis.chartAppearance;
	const lineStyle = appearance?.lineStyle ?? panelAppearance?.lineStyle;
	const lineInterpolation =
		appearance?.lineInterpolation ?? panelAppearance?.lineInterpolation;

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
			<AxisSideField
				testId={`${testId}-side`}
				value={axis.side}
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
				onChange={(next): void => onChange({ ...axis, isLogScale: next === 'log' })}
			/>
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
			{panelAppearance && (
				<>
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
				</>
			)}
		</div>
	);
}

export default SecondaryAxisFields;
