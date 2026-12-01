import { useRef, useState } from 'react';
import { ArrowLeftToLine, ArrowRightToLine, Plus } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import {
	DashboardtypesAxisSideDTO,
	type DashboardtypesSecondaryAxisDTO,
} from 'api/generated/services/sigNoz.schemas';
import { v4 as uuid } from 'uuid';

import ConfigField from '../../controls/ConfigField/ConfigField';
import type { PanelChartAppearanceSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import type { FieldResetProps } from '../../utils/changes';
import ThresholdRowShell from '../ThresholdsSection/rows/shared/ThresholdRowShell';
import {
	MAX_READABLE_AXES,
	PERCENT_STACK_HINT,
	TOO_MANY_AXES_HINT,
} from './options';
import SecondaryAxisFields from './SecondaryAxisFields';

import styles from './AxesSection.module.scss';

interface SecondaryAxesListProps extends FieldResetProps {
	axes: DashboardtypesSecondaryAxisDTO[];
	/** Value column keys the panel's queries produce; empty when only a run can tell. */
	valueColumnKeys: string[];
	/** The panel's line settings; unset hides the per-axis line fields (Bar). */
	panelAppearance?: PanelChartAppearanceSlice;
	/** A percent stack keeps every series on the primary axis. */
	isPercentStacked: boolean;
	metricUnit?: string;
	onChange: (next: DashboardtypesSecondaryAxisDTO[]) => void;
}

/** Ids only need to be unique within the panel; thresholds refer to them. */
const newAxisId = (): string => uuid().slice(0, 8);

const SIDE_LABEL: Record<DashboardtypesAxisSideDTO, string> = {
	[DashboardtypesAxisSideDTO.left]: 'Left',
	[DashboardtypesAxisSideDTO.right]: 'Right',
};

/**
 * The `axes.secondary` list, with the thresholds list's mechanics: one row edits at a
 * time, edits stream into the spec so the preview follows, a freshly-added row is
 * removed if discarded before saving, and Discard on an existing row restores it.
 */
function SecondaryAxesList({
	axes,
	valueColumnKeys,
	panelAppearance,
	isPercentStacked,
	metricUnit,
	changed,
	onReset,
	onChange,
}: SecondaryAxesListProps): JSX.Element {
	const [editingIndex, setEditingIndex] = useState<number | null>(null);
	const [unsavedIndex, setUnsavedIndex] = useState<number | null>(null);
	const editSnapshot = useRef<DashboardtypesSecondaryAxisDTO | null>(null);

	const tooMany = axes.length + 1 > MAX_READABLE_AXES;
	const help = isPercentStacked
		? PERCENT_STACK_HINT
		: tooMany
			? TOO_MANY_AXES_HINT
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
			{ id: newAxisId(), side: DashboardtypesAxisSideDTO.right, series: [] },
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

	const discardAt = (index: number) => (): void => {
		if (index === unsavedIndex) {
			removeAt(index);
			return;
		}
		const original = editSnapshot.current;
		if (original) {
			onChange(axes.map((axis, i) => (i === index ? original : axis)));
		}
		setEditingIndex(null);
	};

	const summaryOf = (
		axis: DashboardtypesSecondaryAxisDTO,
		index: number,
	): { title: string; subtitle: string } => {
		const series = axis.series ?? [];
		const name = `Secondary axis ${index + 1}`;
		const seriesText = series.length > 0 ? series.join(', ') : 'no series';
		return {
			title: axis.unit ? `${name} · ${axis.unit}` : name,
			subtitle: `${SIDE_LABEL[axis.side ?? DashboardtypesAxisSideDTO.left]} · ${seriesText}`,
		};
	};

	return (
		<ConfigField
			label="Secondary axes"
			help={help}
			changed={changed}
			onReset={onReset}
		>
			<div className={styles.axisList}>
				{axes.map((axis, index) => {
					const boundElsewhere = new Set(
						axes.flatMap((other, i) => (i === index ? [] : (other.series ?? []))),
					);
					const { title, subtitle } = summaryOf(axis, index);
					const SideIcon =
						axis.side === DashboardtypesAxisSideDTO.right
							? ArrowRightToLine
							: ArrowLeftToLine;
					return (
						<ThresholdRowShell
							key={axis.id}
							index={index}
							testIdPrefix="secondary-axis"
							noun="secondary axis"
							marker={<SideIcon size={14} aria-hidden />}
							isEditing={editingIndex === index}
							isNew={unsavedIndex === index}
							title={title}
							subtitle={subtitle}
							onEdit={(): void => beginEdit(index)}
							onSave={save}
							onDiscard={discardAt(index)}
							onRemove={(): void => removeAt(index)}
						>
							<SecondaryAxisFields
								index={index}
								axis={axis}
								seriesKeys={valueColumnKeys.filter((key) => !boundElsewhere.has(key))}
								hasKnownKeys={valueColumnKeys.length > 0}
								panelAppearance={panelAppearance}
								metricUnit={metricUnit}
								onChange={updateAt(index)}
							/>
						</ThresholdRowShell>
					);
				})}
				<Button
					size="md"
					type="button"
					variant="dashed"
					color="secondary"
					prefix={<Plus size={14} />}
					testId="panel-editor-v2-add-axis"
					disabled={isPercentStacked}
					disabledTooltip={PERCENT_STACK_HINT}
					onClick={addAxis}
				>
					Add axis
				</Button>
			</div>
		</ConfigField>
	);
}

export default SecondaryAxesList;
