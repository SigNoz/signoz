import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import {
	DashboardtypesComparisonOperatorDTO,
	type DashboardtypesComparisonThresholdDTO,
	type DashboardtypesScatterPlotThresholdDTO,
	type DashboardtypesTableThresholdDTO,
	DashboardtypesThresholdAxisDTO,
	DashboardtypesThresholdFormatDTO,
} from 'api/generated/services/sigNoz.schemas';
import {
	AnyThreshold,
	SECTION_METADATA,
	SectionKind,
	ThresholdAxisPicker,
	ThresholdVariant,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { ThresholdColor } from 'pages/DashboardPage/DashboardContainer/Panels/types/threshold';
import { PRIMARY_AXIS_ID } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/constants';

import type { TableColumnOption } from '../../../hooks/useTableColumns';
import type { SectionEditorContext } from '../../sectionContext';
import { resolveColorColumn } from './colorColumn';
import ComparisonThresholdRow from './rows/ComparisonThresholdRow';
import LabelThresholdRow from './rows/LabelThresholdRow';
import TableThresholdRow from './rows/TableThresholdRow';
import { secondaryAxisOptions } from './secondaryAxisOptions';

import styles from './ThresholdsSection.module.scss';

// New thresholds default to red (the first palette preset); the user recolors per rule.
const DEFAULT_THRESHOLD_COLOR = ThresholdColor.RED;

const HELP: Record<ThresholdVariant, string> = {
	label:
		'Draws a dashed line across the chart at a value, so you can see when data crosses it.',
	comparison:
		'Changes the number’s color when it crosses a value. Useful for green / amber / red status.',
	table: 'Colors cells in a column when they cross a value.',
	color:
		'Colors a location when its Color by value crosses a value, in place of the palette.',
};

// Add-button testId per variant — kept stable so existing E2E/unit selectors hold.
const ADD_TESTID: Record<ThresholdVariant, string> = {
	label: 'panel-editor-v2-add-threshold',
	comparison: 'panel-editor-v2-add-comparison-threshold',
	table: 'panel-editor-v2-add-table-threshold',
	color: 'panel-editor-v2-add-color-threshold',
};

// Seed for a freshly-added row, in the shape the variant's editor + spec expect.
function defaultThreshold(
	variant: ThresholdVariant,
	tableColumns: TableColumnOption[],
	axisPicker: ThresholdAxisPicker | undefined,
): AnyThreshold {
	switch (variant) {
		case 'comparison':
			return {
				value: 0,
				color: DEFAULT_THRESHOLD_COLOR,
				operator: DashboardtypesComparisonOperatorDTO.above,
				format: DashboardtypesThresholdFormatDTO.text,
			};
		case 'color':
			return {
				value: 0,
				color: DEFAULT_THRESHOLD_COLOR,
				operator: DashboardtypesComparisonOperatorDTO.above,
			};
		case 'table':
			return {
				columnName: tableColumns[0]?.key ?? '',
				value: 0,
				color: DEFAULT_THRESHOLD_COLOR,
				operator: DashboardtypesComparisonOperatorDTO.above,
				format: DashboardtypesThresholdFormatDTO.background,
			};
		default:
			return {
				value: 0,
				color: DEFAULT_THRESHOLD_COLOR,
				label: '',
				...(axisPicker === ThresholdAxisPicker.SCATTER && {
					axis: DashboardtypesThresholdAxisDTO.y,
				}),
				...(axisPicker === ThresholdAxisPicker.SECONDARY && {
					axisId: PRIMARY_AXIS_ID,
				}),
			};
	}
}

type ThresholdsSectionProps = {
	value: AnyThreshold[] | undefined;
	/** `variant` picks the row editor + element shape; defaults to `label`. */
	controls?: { variant?: ThresholdVariant; axis?: ThresholdAxisPicker };
	onChange: (next: AnyThreshold[]) => void;
} & Pick<
	SectionEditorContext,
	| 'yAxisUnit'
	| 'tableColumns'
	| 'axisColumnUnits'
	| 'primaryAxisLabel'
	| 'secondaryAxes'
	| 'registerHeaderAction'
	| 'geoMapPlacement'
>;

/**
 * Edits the `thresholds` slice for every panel kind. All variants share the same
 * list mechanics (one row edits at a time; a freshly-added row opens in edit mode and
 * is removed if discarded before saving) and differ only in the row editor, picked by
 * `controls.variant`: `label` (TimeSeries/Bar), `comparison` (Number), `table` (Table).
 */
function ThresholdsSection({
	value,
	controls,
	onChange,
	yAxisUnit,
	tableColumns = [],
	axisColumnUnits,
	primaryAxisLabel,
	secondaryAxes,
	registerHeaderAction,
	geoMapPlacement,
}: ThresholdsSectionProps): JSX.Element {
	const variant = controls?.variant ?? ThresholdVariant.LABEL;
	const colorColumn =
		variant === ThresholdVariant.COLOR
			? resolveColorColumn(geoMapPlacement, tableColumns)
			: undefined;
	const withAxis = controls?.axis === ThresholdAxisPicker.SCATTER;
	// Offered only once there is an axis to pick besides the primary.
	const axisOptions =
		controls?.axis === ThresholdAxisPicker.SECONDARY && secondaryAxes?.length
			? secondaryAxisOptions(yAxisUnit, primaryAxisLabel, secondaryAxes)
			: undefined;
	const thresholds = value ?? [];
	// Which row is being edited, and whether it was just added (so Discard removes it).
	const [editingIndex, setEditingIndex] = useState<number | null>(null);
	const [unsavedIndex, setUnsavedIndex] = useState<number | null>(null);
	// The saved threshold captured on edit entry, restored if the edit is discarded
	// (edits stream into the spec live, so Discard can't just drop a local draft).
	const editSnapshot = useRef<AnyThreshold | null>(null);

	// Removing an axis moves or drops its thresholds, so an open draft may hold the removed
	// axis, or the indices above may have shifted.
	const [previousAxes, setPreviousAxes] = useState(secondaryAxes);
	if (secondaryAxes !== previousAxes) {
		setPreviousAxes(secondaryAxes);
		const axisIds = new Set(secondaryAxes?.map((axis) => axis.id));
		if (previousAxes?.some((axis) => !axisIds.has(axis.id))) {
			setEditingIndex(null);
			setUnsavedIndex(null);
		}
	}

	const updateAt =
		(index: number) =>
		(next: AnyThreshold): void => {
			onChange(thresholds.map((t, i) => (i === index ? next : t)));
		};

	const addThreshold = useCallback((): void => {
		const current = value ?? [];
		onChange([
			...current,
			defaultThreshold(variant, tableColumns, controls?.axis),
		]);
		setEditingIndex(current.length);
		setUnsavedIndex(current.length);
	}, [value, onChange, variant, tableColumns, controls?.axis]);

	useEffect(() => {
		registerHeaderAction?.(addThreshold);
		return (): void => registerHeaderAction?.(null);
	}, [registerHeaderAction, addThreshold]);

	const beginEdit = (index: number): void => {
		editSnapshot.current = thresholds[index] ?? null;
		setEditingIndex(index);
	};

	const saveAt =
		(index: number) =>
		(next: AnyThreshold): void => {
			onChange(thresholds.map((t, i) => (i === index ? next : t)));
			setEditingIndex(null);
			setUnsavedIndex(null);
		};

	const removeAt = (index: number): void => {
		onChange(thresholds.filter((_, i) => i !== index));
		setEditingIndex(null);
		setUnsavedIndex(null);
	};

	const discardAt = (index: number) => (): void => {
		// A never-saved row is removed; otherwise revert the live edits to the snapshot.
		if (index === unsavedIndex) {
			removeAt(index);
			return;
		}
		const original = editSnapshot.current;
		if (original) {
			onChange(thresholds.map((t, i) => (i === index ? original : t)));
		}
		setEditingIndex(null);
	};

	const renderRow = (threshold: AnyThreshold, index: number): JSX.Element => {
		// Shared row controls; the threshold value is narrowed per variant at this
		// branch boundary — the slice only ever holds the active variant's shape.
		const common = {
			index,
			yAxisUnit,
			isEditing: editingIndex === index,
			isNew: unsavedIndex === index,
			onEdit: (): void => beginEdit(index),
			onSave: saveAt(index),
			onLiveChange: updateAt(index),
			onDiscard: discardAt(index),
			onRemove: (): void => removeAt(index),
		};

		if (variant === 'comparison') {
			return (
				<ComparisonThresholdRow
					// eslint-disable-next-line react/no-array-index-key
					key={index}
					threshold={threshold as DashboardtypesComparisonThresholdDTO}
					{...common}
				/>
			);
		}
		if (variant === 'color') {
			return (
				<ComparisonThresholdRow
					// eslint-disable-next-line react/no-array-index-key
					key={index}
					threshold={threshold as DashboardtypesComparisonThresholdDTO}
					withFormat={false}
					{...common}
					yAxisUnit={colorColumn?.unit}
					scopeLabel="color column unit"
					target={colorColumn?.label}
					unscopedHint={`The color column has no unit, so values compare as entered. Set its unit under ${SECTION_METADATA[SectionKind.Formatting].title} to convert.`}
				/>
			);
		}
		if (variant === 'table') {
			return (
				<TableThresholdRow
					// eslint-disable-next-line react/no-array-index-key
					key={index}
					threshold={threshold as DashboardtypesTableThresholdDTO}
					tableColumns={tableColumns}
					{...common}
				/>
			);
		}
		return (
			<LabelThresholdRow
				// eslint-disable-next-line react/no-array-index-key
				key={index}
				threshold={threshold as DashboardtypesScatterPlotThresholdDTO}
				showAxis={withAxis}
				axisUnits={axisColumnUnits}
				axisOptions={axisOptions}
				{...common}
			/>
		);
	};

	return (
		<div className={styles.list}>
			<span className={styles.help}>
				{colorColumn
					? `Colors a location when ${colorColumn.label} crosses a value, in place of the palette.`
					: HELP[variant]}
			</span>
			{thresholds.map(renderRow)}

			<Button
				size="md"
				type="button"
				variant="dashed"
				color="secondary"
				prefix={<Plus size={14} />}
				testId={ADD_TESTID[variant]}
				onClick={addThreshold}
			>
				Add threshold
			</Button>
		</div>
	);
}

export default ThresholdsSection;
