import { useCallback } from 'react';
import { Typography } from '@signozhq/ui/typography';
import { Input } from 'antd';
import {
	type DashboardtypesAxisThresholdDTO,
	type DashboardtypesScatterPlotThresholdDTO,
	DashboardtypesThresholdAxisDTO,
} from 'api/generated/services/sigNoz.schemas';
import { PRIMARY_AXIS_ID } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/constants';
import { formatPanelValue } from 'pages/DashboardPage/DashboardContainer/Panels/utils/formatPanelValue';

import ThresholdAmountField from './shared/ThresholdAmountField';
import ThresholdAxisField from './shared/ThresholdAxisField';
import ThresholdAxisSelect, {
	type ThresholdAxisOption,
} from './shared/ThresholdAxisSelect';
import ThresholdColorField from './shared/ThresholdColorField';
import ThresholdMarker from './shared/ThresholdMarker';
import ThresholdRowShell from './shared/ThresholdRowShell';
import { useThresholdDraft } from './shared/useThresholdDraft';

import styles from '../ThresholdsSection.module.scss';

/** Scatter Plot sets `axis`; the time charts set `axisId`. */
type LabelThreshold = DashboardtypesScatterPlotThresholdDTO &
	Partial<Pick<DashboardtypesAxisThresholdDTO, 'axisId'>>;

interface LabelThresholdRowProps {
	index: number;
	threshold: LabelThreshold;
	/** Panel formatting unit — scopes the unit picker to its category (V1 parity). */
	yAxisUnit?: string;
	/** Shows the x/y picker; the unit picker then scopes to the picked axis's unit. */
	showAxis?: boolean;
	axisUnits?: { x?: string; y?: string };
	/** The primary and secondary axes to pick from; set only when there is a choice. */
	axisOptions?: ThresholdAxisOption[];
	isEditing: boolean;
	isNew: boolean;
	onEdit: () => void;
	onSave: (next: LabelThreshold) => void;
	onLiveChange: (next: LabelThreshold) => void;
	onDiscard: () => void;
	onRemove: () => void;
}

/** Value + color + label threshold (TimeSeries / Bar): a line drawn on the chart. */
function LabelThresholdRow({
	index,
	threshold,
	yAxisUnit,
	showAxis,
	axisUnits,
	axisOptions,
	isEditing,
	isNew,
	onEdit,
	onSave,
	onLiveChange,
	onDiscard,
	onRemove,
}: LabelThresholdRowProps): JSX.Element {
	const { draft, setDraft, setValue } = useThresholdDraft(
		threshold,
		isEditing,
		onLiveChange,
	);

	// Persist an empty-string label when none was entered — the spec requires a string.
	const handleSave = useCallback((): void => {
		onSave({ ...draft, label: draft.label ?? '' });
	}, [onSave, draft]);

	const handleAxisIdChange = useCallback(
		(axisId: string): void => setDraft((d) => ({ ...d, axisId })),
		[setDraft],
	);

	const draftAxis = draft.axis ?? DashboardtypesThresholdAxisDTO.y;
	const draftAxisOption = axisOptions?.find(
		(option) => option.value === (draft.axisId ?? PRIMARY_AXIS_ID),
	);
	const scopeUnit = axisOptions
		? draftAxisOption?.unit
		: showAxis
			? axisUnits?.[draftAxis]
			: yAxisUnit;
	const axisName = axisOptions
		? axisOptions.find(
				(option) => option.value === (threshold.axisId ?? PRIMARY_AXIS_ID),
			)?.label
		: showAxis
			? `${(threshold.axis ?? DashboardtypesThresholdAxisDTO.y).toUpperCase()} axis`
			: undefined;
	const subtitle = [axisName, threshold.label].filter(Boolean).join(' · ');

	return (
		<ThresholdRowShell
			index={index}
			testIdPrefix="threshold"
			marker={<ThresholdMarker kind="line" color={threshold.color} />}
			isEditing={isEditing}
			isNew={isNew}
			title={`Line at ${formatPanelValue(threshold.value, threshold.unit)}`}
			subtitle={subtitle}
			onEdit={onEdit}
			onSave={handleSave}
			onDiscard={onDiscard}
			onRemove={onRemove}
		>
			{showAxis && (
				<ThresholdAxisField
					testId={`threshold-axis-${index}`}
					value={draftAxis}
					onChange={(axis): void => setDraft((d) => ({ ...d, axis }))}
				/>
			)}
			{axisOptions && (
				<ThresholdAxisSelect
					testId={`threshold-axis-${index}`}
					value={draft.axisId ?? PRIMARY_AXIS_ID}
					options={axisOptions}
					onChange={handleAxisIdChange}
				/>
			)}
			<ThresholdAmountField
				label="Draw a line at"
				testIdPrefix="threshold"
				index={index}
				value={draft.value}
				onValueChange={setValue}
				unit={draft.unit}
				scopeUnit={scopeUnit}
				scopeLabel={
					axisOptions ? 'axis unit' : `${showAxis ? draftAxis : 'y'}-axis unit`
				}
				onUnitChange={(unit): void => setDraft((d) => ({ ...d, unit }))}
			/>
			<ThresholdColorField
				testId={`threshold-color-${index}`}
				value={draft.color}
				onChange={(color): void => setDraft((d) => ({ ...d, color }))}
			/>
			<div className={styles.field}>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="secondary"
					as="span"
					textOverflow="wrap"
				>
					Label <span className={styles.optional}>· optional</span>
				</Typography>
				<Input
					data-testid={`threshold-label-${index}`}
					aria-label="Label"
					placeholder="e.g. SLO breach"
					value={draft.label ?? ''}
					onChange={(e): void => setDraft((d) => ({ ...d, label: e.target.value }))}
				/>
			</div>
		</ThresholdRowShell>
	);
}

export default LabelThresholdRow;
