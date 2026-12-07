import { useRef, useState } from 'react';
import { ArrowLeftToLine, ArrowRightToLine, Plus } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import {
	type DashboardtypesSecondaryAxisDTO,
	DashboardtypesSecondaryAxisSideDTO,
	DashboardtypesStackModeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { v4 as uuid } from 'uuid';

import ConfigField from '../../controls/ConfigField/ConfigField';
import type { ConfigTileItem } from '../../controls/ConfigTiles/ConfigTiles';
import type { PanelChartAppearanceSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import type { FieldResetProps } from '../../utils/changes';
import ThresholdRowShell from '../ThresholdsSection/rows/shared/ThresholdRowShell';
import {
	MAX_READABLE_AXES,
	SAME_UNIT_LABEL_HINT,
	TOO_MANY_AXES_HINT,
} from './options';
import SecondaryAxisDialog from './SecondaryAxisDialog';
import SecondaryAxisFields from './SecondaryAxisFields';

import styles from './AxesSection.module.scss';

interface SecondaryAxesListProps extends FieldResetProps {
	axes: DashboardtypesSecondaryAxisDTO[];
	/** Value column keys the panel's queries produce; empty when only a run can tell. */
	valueColumnKeys: string[];
	/** The panel's line settings; unset hides the per-axis line fields (Bar). */
	panelAppearance?: PanelChartAppearanceSlice;
	/** The stack modes the kind offers its secondary axes; unset hides the field (Time Series). */
	stackModes?: ConfigTileItem<DashboardtypesStackModeDTO>[];
	/** The primary axis unit and label, which a secondary axis may duplicate. */
	primaryUnit?: string;
	primaryLabel?: string;
	metricUnit?: string;
	onChange: (next: DashboardtypesSecondaryAxisDTO[]) => void;
}

/** Ids only need to be unique within the panel; thresholds refer to them. */
const newAxisId = (): string => uuid().slice(0, 8);

const SIDE_LABEL: Record<DashboardtypesSecondaryAxisSideDTO, string> = {
	[DashboardtypesSecondaryAxisSideDTO.left]: 'Left',
	[DashboardtypesSecondaryAxisSideDTO.right]: 'Right',
};

/** Whether two axes share a unit while either has no label to tell them apart. */
function hasUnlabelledSameUnit(
	axes: Array<{ unit?: string; label?: string }>,
): boolean {
	const byUnit = new Map<string, Array<{ label?: string }>>();
	axes.forEach((axis) => {
		if (axis.unit) {
			byUnit.set(axis.unit, [...(byUnit.get(axis.unit) ?? []), axis]);
		}
	});
	return [...byUnit.values()].some(
		(sameUnit) => sameUnit.length > 1 && sameUnit.some((axis) => !axis.label),
	);
}

/**
 * The `axes.secondary` list: one summary row per axis, each edited in a dialog. Edits
 * stream into the spec so the preview follows; a freshly-added axis is removed if the
 * dialog is cancelled before saving, and Cancel on an existing axis restores it.
 */
function SecondaryAxesList({
	axes,
	valueColumnKeys,
	panelAppearance,
	stackModes,
	primaryUnit,
	primaryLabel,
	metricUnit,
	changed,
	onReset,
	onChange,
}: SecondaryAxesListProps): JSX.Element {
	const [editingIndex, setEditingIndex] = useState<number | null>(null);
	const [unsavedIndex, setUnsavedIndex] = useState<number | null>(null);
	const editSnapshot = useRef<DashboardtypesSecondaryAxisDTO | null>(null);

	const tooMany = axes.length + 1 > MAX_READABLE_AXES;
	const help = tooMany
		? TOO_MANY_AXES_HINT
		: hasUnlabelledSameUnit([{ unit: primaryUnit, label: primaryLabel }, ...axes])
			? SAME_UNIT_LABEL_HINT
			: undefined;

	const updateAt =
		(index: number) =>
		(next: DashboardtypesSecondaryAxisDTO): void => {
			onChange(axes.map((axis, i) => (i === index ? next : axis)));
		};

	const removeAt = (index: number): void => {
		onChange(axes.filter((_axis, i) => i !== index));
		setEditingIndex(null);
		setUnsavedIndex(null);
	};

	const addAxis = (): void => {
		onChange([
			...axes,
			{
				id: newAxisId(),
				side: DashboardtypesSecondaryAxisSideDTO.right,
				series: [],
				...(stackModes && { stack: DashboardtypesStackModeDTO.none }),
			},
		]);
		setEditingIndex(axes.length);
		setUnsavedIndex(axes.length);
	};

	const beginEdit = (index: number): void => {
		editSnapshot.current = axes[index] ?? null;
		setEditingIndex(index);
	};

	const save = (): void => {
		setEditingIndex(null);
		setUnsavedIndex(null);
	};

	const discard = (): void => {
		if (editingIndex === null) {
			return;
		}
		if (editingIndex === unsavedIndex) {
			removeAt(editingIndex);
			return;
		}
		const original = editSnapshot.current;
		if (original) {
			onChange(axes.map((axis, i) => (i === editingIndex ? original : axis)));
		}
		setEditingIndex(null);
	};

	const summaryOf = (
		axis: DashboardtypesSecondaryAxisDTO,
		index: number,
	): { title: string; subtitle: string } => {
		const series = axis.series ?? [];
		const name = axis.label || `Secondary axis ${index + 1}`;
		const seriesText = series.length > 0 ? series.join(', ') : 'no series';
		return {
			title: axis.unit ? `${name} · ${axis.unit}` : name,
			subtitle: `${SIDE_LABEL[axis.side ?? DashboardtypesSecondaryAxisSideDTO.right]} · ${seriesText}`,
		};
	};

	const editing = editingIndex === null ? null : axes[editingIndex];
	const boundElsewhere = new Set(
		axes.flatMap((other, i) => (i === editingIndex ? [] : (other.series ?? []))),
	);

	return (
		<ConfigField
			label="Secondary axes"
			help={help}
			changed={changed}
			onReset={onReset}
		>
			<div className={styles.axisList}>
				{axes.map((axis, index) => {
					const { title, subtitle } = summaryOf(axis, index);
					const SideIcon =
						axis.side === DashboardtypesSecondaryAxisSideDTO.left
							? ArrowLeftToLine
							: ArrowRightToLine;
					return (
						<ThresholdRowShell
							key={axis.id}
							index={index}
							testIdPrefix="secondary-axis"
							noun="secondary axis"
							marker={<SideIcon size={14} aria-hidden />}
							isEditing={false}
							title={title}
							subtitle={subtitle}
							onEdit={(): void => beginEdit(index)}
							onRemove={(): void => removeAt(index)}
						/>
					);
				})}
				<Button
					size="md"
					type="button"
					variant="dashed"
					color="secondary"
					prefix={<Plus size={14} />}
					testId="panel-editor-v2-add-axis"
					onClick={addAxis}
				>
					Add axis
				</Button>
			</div>
			{editingIndex !== null && editing && (
				<SecondaryAxisDialog
					open
					index={editingIndex}
					isNew={unsavedIndex === editingIndex}
					onSave={save}
					onDiscard={discard}
				>
					<SecondaryAxisFields
						index={editingIndex}
						axis={editing}
						seriesKeys={valueColumnKeys.filter((key) => !boundElsewhere.has(key))}
						hasKnownKeys={valueColumnKeys.length > 0}
						panelAppearance={panelAppearance}
						stackModes={stackModes}
						metricUnit={metricUnit}
						onChange={updateAt(editingIndex)}
					/>
				</SecondaryAxisDialog>
			)}
		</ConfigField>
	);
}

export default SecondaryAxesList;
