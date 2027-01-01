import type { ReactNode } from 'react';
import cx from 'classnames';
import { resolveFillOpacity } from 'lib/uPlotV2/utils/fillOpacity';
import type {
	PanelChartAppearanceSlice,
	SectionControls,
	SectionKind,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import ConfigField from '../../controls/ConfigField/ConfigField';
import ConfigSlider from '../../controls/ConfigSlider/ConfigSlider';
import ConfigSwitch from '../../controls/ConfigSwitch/ConfigSwitch';
import ConfigTiles from '../../controls/ConfigTiles/ConfigTiles';
import { SWITCH_SKETCHES } from '../../controls/drawings/switchSketches';
import type { SectionEditorContext } from '../../sectionContext';
import { createFieldResetter } from '../../utils/changes';
import { resolveBubbleRadius } from 'pages/DashboardPage/DashboardContainer/Panels/kinds/GeoMapPanel/utils/chartOptions';

import ConfigRangeSlider from '../../controls/ConfigRangeSlider/ConfigRangeSlider';
import { PANEL_DEFAULT_TEXT } from './constants';
import DisconnectValuesField from './DisconnectValuesField';
import DistributionPercentilesField from './DistributionPercentilesField';
import GeoMapColorsField from './GeoMapColorsField';
import HeatmapColorsField from './HeatmapColorsField';
import PointsFields from './PointsFields';
import {
	FILL_MODE_OPTIONS,
	FILLED_FILL_MODE_OPTIONS,
	LINE_INTERPOLATION_HELP,
	LINE_INTERPOLATION_OPTIONS,
	LINE_STYLE_OPTIONS,
} from './options';
import {
	type AppearanceField,
	type AppearanceFieldStatus,
	FieldSource,
} from './types';
import { formatOpacity, formatPointSizeRange, getStatusProps } from './utils';

import styles from './ChartAppearanceSection.module.scss';

const FILL_OPACITY_STEP = 0.01;

/** Geo map circle radius bounds, in px; the spec accepts the same. */
const BUBBLE_RADIUS_BOUNDS = { min: 1, max: 64 };

interface ChartAppearanceFieldsProps extends Pick<
	SectionEditorContext,
	'stepInterval' | 'sizeColumnLabel' | 'geoMapPlacement'
> {
	/** What the chart draws with; for a query, its overrides over the panel's. */
	value: PanelChartAppearanceSlice | undefined;
	defaultValue?: PanelChartAppearanceSlice;
	savedValue?: PanelChartAppearanceSlice;
	controls: SectionControls[SectionKind.ChartAppearance];
	getFieldStatus: (...fields: AppearanceField[]) => AppearanceFieldStatus;
	/** Shown under a field whose source is the stack. */
	stackHelp?: ReactNode;
	/** Gets the edited fields only. */
	onChange: (fields: Partial<PanelChartAppearanceSlice>) => void;
}

/**
 * The chart appearance controls, for the panel's defaults and for one query alike, so a
 * new line control reaches both. Each is gated by its `controls` flag.
 */
function ChartAppearanceFields({
	value,
	defaultValue,
	savedValue,
	controls,
	getFieldStatus,
	stackHelp,
	onChange,
	stepInterval,
	sizeColumnLabel,
	geoMapPlacement,
}: ChartAppearanceFieldsProps): JSX.Element {
	const reset = createFieldResetter(value, savedValue, onChange);
	const interpolation = value?.lineInterpolation;
	const lineStyle = getFieldStatus('lineStyle');
	const lineInterpolation = getFieldStatus('lineInterpolation');
	const fill = getFieldStatus('fillMode', 'fillOpacity');
	const showPoints = getFieldStatus('showPoints');
	const spanGaps = getFieldStatus('spanGaps');

	return (
		<>
			{controls.percentiles && (
				<DistributionPercentilesField
					value={value?.percentiles}
					defaultValue={defaultValue?.percentiles}
					savedValue={savedValue?.percentiles}
					onChange={(percentiles): void => onChange({ percentiles })}
				/>
			)}

			{controls.lineStyle && (
				<ConfigField label="Line" {...getStatusProps(lineStyle).field}>
					<ConfigTiles
						testId="panel-editor-v2-line-style"
						aria-label="Line style"
						value={value?.lineStyle}
						items={LINE_STYLE_OPTIONS}
						{...getStatusProps(lineStyle).tiles}
						onChange={(lineStyle): void => onChange({ lineStyle })}
					/>
				</ConfigField>
			)}

			{controls.lineInterpolation && (
				<ConfigField
					label="How points connect"
					help={
						lineInterpolation.source === FieldSource.STACK
							? stackHelp
							: interpolation && LINE_INTERPOLATION_HELP[interpolation]
					}
					{...getStatusProps(lineInterpolation).field}
				>
					<ConfigTiles
						testId="panel-editor-v2-line-interpolation"
						aria-label="How points connect"
						value={interpolation}
						items={LINE_INTERPOLATION_OPTIONS}
						{...getStatusProps(lineInterpolation).tiles}
						onChange={(lineInterpolation): void => onChange({ lineInterpolation })}
					/>
				</ConfigField>
			)}

			{controls.fillMode && (
				<ConfigField label="Area under the line" {...getStatusProps(fill).field}>
					<ConfigTiles
						testId="panel-editor-v2-fill-mode"
						aria-label="Area under the line"
						value={value?.fillMode}
						items={
							controls.fillOpacity ? FILLED_FILL_MODE_OPTIONS : FILL_MODE_OPTIONS
						}
						{...getStatusProps(getFieldStatus('fillMode')).tiles}
						onChange={(fillMode): void => onChange({ fillMode })}
					/>
					{controls.fillOpacity && (
						<div className={cx(styles.inset, styles.insetRow)}>
							<span className={styles.insetLabel}>Opacity</span>
							<div className={styles.opacitySlider}>
								<ConfigSlider
									testId="panel-editor-v2-fill-opacity"
									// The chart's own default, so the thumb starts where an unset fill renders.
									value={resolveFillOpacity(value?.fillOpacity)}
									min={0}
									max={1}
									step={FILL_OPACITY_STEP}
									formatValue={formatOpacity}
									onChange={(fillOpacity): void => onChange({ fillOpacity })}
								/>
							</div>
						</div>
					)}
				</ConfigField>
			)}

			{controls.showPoints && (
				<ConfigSwitch
					testId="panel-editor-v2-show-points"
					title="Show points"
					description="Marks each sample the query returned."
					sketch={SWITCH_SKETCHES.points}
					changed={showPoints.changed}
					{...(showPoints.source && {
						onReset: showPoints.onReset,
						aside: showPoints.changed ? undefined : PANEL_DEFAULT_TEXT,
					})}
					value={value?.showPoints ?? false}
					onChange={(showPoints): void => onChange({ showPoints })}
				/>
			)}

			{controls.points && (
				<PointsFields
					value={value?.points}
					savedValue={savedValue?.points}
					sizeColumnLabel={sizeColumnLabel}
					onChange={(points): void => onChange({ points })}
				/>
			)}

			{controls.spanGaps && (
				<DisconnectValuesField
					testId="panel-editor-v2-span-gaps"
					value={value?.spanGaps}
					stepInterval={stepInterval}
					status={spanGaps}
					stackHelp={stackHelp}
					onChange={(spanGaps): void => onChange({ spanGaps })}
				/>
			)}

			{controls.colors && (
				<HeatmapColorsField
					value={value?.colors}
					savedValue={savedValue?.colors}
					onChange={(colors): void => onChange({ colors })}
				/>
			)}

			{controls.mapColors && (
				<GeoMapColorsField
					value={value?.colors}
					savedValue={savedValue?.colors}
					onChange={(colors): void => onChange({ colors })}
				/>
			)}

			{controls.bubbles && (
				<ConfigField
					label="Circle size"
					help="Radius of the smallest and largest circle, in pixels."
					{...reset('bubbles')}
				>
					<ConfigRangeSlider
						testId="panel-editor-v2-geo-map-bubble-radius"
						// The chart's default for the layer, so thumbs start where an unset range draws.
						value={resolveBubbleRadius(
							value?.bubbles,
							geoMapPlacement?.data.layer ?? 'regions',
						)}
						min={BUBBLE_RADIUS_BOUNDS.min}
						max={BUBBLE_RADIUS_BOUNDS.max}
						step={1}
						formatValue={formatPointSizeRange}
						onChange={([minRadius, maxRadius]): void =>
							onChange({ bubbles: { minRadius, maxRadius } })
						}
					/>
				</ConfigField>
			)}

			{controls.labels && (
				<ConfigSwitch
					testId="panel-editor-v2-geo-map-labels"
					title="Show names"
					description="Country and state names, each once it fits inside its shape."
					changed={reset('labels').changed}
					value={value?.labels ?? true}
					onChange={(labels): void => onChange({ labels })}
				/>
			)}
		</>
	);
}

export default ChartAppearanceFields;
