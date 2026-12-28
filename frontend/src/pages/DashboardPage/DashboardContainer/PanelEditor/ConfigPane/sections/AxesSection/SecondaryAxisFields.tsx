import { Input } from '@signozhq/ui/input';
import {
	type DashboardtypesPrecisionOptionDTO,
	type DashboardtypesSecondaryAxisDTO,
	DashboardtypesSecondaryAxisSideDTO,
	type DashboardtypesStackModeDTO,
} from 'api/generated/services/sigNoz.schemas';
import YAxisUnitSelector from 'components/YAxisUnitSelector';
import { YAxisSource } from 'components/YAxisUnitSelector/types';
import {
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
import DecimalsField from '../FormattingSection/DecimalsField';
import { DEFAULT_DECIMAL_PRECISION } from '../FormattingSection/options';
import { STACK_MODE_HELP } from '../VisualizationSection/options';
import AxisFields from './AxisFields';
import AxisRangeField from './AxisRangeField';
import AxisScaleField from './AxisScaleField';
import AxisSideField from './AxisSideField';
import {
	LAST_PRIMARY_SERIES_HINT,
	LOG_SCALE_OPTIONS,
	NO_SERIES_HINT,
	NO_SERIES_KEYS_HINT,
	SCALE_HELP,
	SECONDARY_SIDE_ITEMS,
} from './options';
import { useSecondaryAxisCallbacks } from './useSecondaryAxisCallbacks';

import styles from './AxesSection.module.scss';

interface SecondaryAxisFieldsProps {
	index: number;
	axis: DashboardtypesSecondaryAxisDTO;
	/** Column keys this axis may take: the panel's value columns not on another axis. */
	seriesKeys: string[];
	/** The only series left on the primary axis, which this one can't take. */
	lastPrimaryKey?: string;
	/** Whether the panel's queries can name their columns before a run. */
	hasKnownKeys: boolean;
	/** The stack modes the kind offers its secondary axes; unset hides the field. */
	stackModes?: ConfigTileItem<DashboardtypesStackModeDTO>[];
	/** The panel's decimals, which the axis follows until it has its own. */
	panelDecimals?: DashboardtypesPrecisionOptionDTO;
	metricUnit?: string;
	onChange: (next: DashboardtypesSecondaryAxisDTO) => void;
}

/**
 * One secondary axis's fields, under the same sections the panel itself has: the series
 * it draws, then their layout, formatting and the axis.
 */
function SecondaryAxisFields({
	index,
	axis,
	seriesKeys,
	lastPrimaryKey,
	hasKnownKeys,
	stackModes,
	panelDecimals = DEFAULT_DECIMAL_PRECISION,
	metricUnit,
	onChange,
}: SecondaryAxisFieldsProps): JSX.Element {
	const testId = `secondary-axis-${index}`;
	const { series, stack } = axis;

	const {
		setSeries,
		setStack,
		setUnit,
		setDecimals,
		setLabel,
		setSide,
		setRange,
		setScale,
	} = useSecondaryAxisCallbacks({
		axis,
		panelDecimals,
		onChange,
	});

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
						items={seriesKeys.map((key) => ({
							value: key,
							label: key,
							disabledReason:
								key === lastPrimaryKey ? LAST_PRIMARY_SERIES_HINT : undefined,
						}))}
						onChange={setSeries}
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
							onChange={setStack}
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
						onChange={setUnit}
					/>
				</ConfigField>
				<DecimalsField
					testId={`${testId}-decimals`}
					value={axis.decimalPrecision ?? panelDecimals}
					unit={axis.unit}
					onChange={setDecimals}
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
								onChange={setLabel}
							/>
						</ConfigInlineField>
						<AxisSideField
							testId={`${testId}-side`}
							value={axis.side}
							defaultSide={DashboardtypesSecondaryAxisSideDTO.right}
							items={SECONDARY_SIDE_ITEMS}
							onChange={setSide}
						/>
						<AxisRangeField testIdPrefix={testId} value={axis} onChange={setRange} />
						<AxisScaleField
							testId={`${testId}-log-scale`}
							aria-label={`Secondary axis ${index + 1} scale`}
							value={axis.isLogScale ? 'log' : 'linear'}
							items={LOG_SCALE_OPTIONS}
							help={SCALE_HELP}
							onChange={setScale}
						/>
					</AxisFields>
				</ConfigField>
			</SettingsSection>
		</div>
	);
}

export default SecondaryAxisFields;
