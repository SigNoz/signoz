import { useCallback } from 'react';
import { Plus } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import {
	DashboardtypesAxisSideDTO,
	type DashboardtypesSecondaryAxisDTO,
	DashboardtypesSecondaryAxisSideDTO,
	DashboardtypesStackModeDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { PanelAxesSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { PRIMARY_AXIS_ID } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/constants';

import ConfigField from '../../controls/ConfigField/ConfigField';
import type { SectionEditorContext } from '../../sectionContext';
import type { FieldResetProps } from '../../utils/changes';
import AxisCard from './AxisCard';
import {
	ADD_AXIS_BLOCKED_HINT,
	MAX_READABLE_AXES,
	NO_SERIES_KEYS_HINT,
	SAME_UNIT_LABEL_HINT,
	TOO_MANY_AXES_HINT,
} from './options';
import {
	describeSeries,
	hasUnlabelledSameUnit,
	listPrimarySeries,
	newAxisId,
	primaryAxisName,
	secondaryAxisName,
} from './secondaryAxes';

import styles from './AxesSection.module.scss';

interface AxisCardListProps
	extends FieldResetProps, Pick<SectionEditorContext, 'onEditAxis'> {
	/** The `axes` slice, whose own fields are the primary axis. */
	primary: PanelAxesSlice | undefined;
	primaryUnit?: string;
	axes: DashboardtypesSecondaryAxisDTO[];
	/** Value column keys the panel's queries produce; empty when only a run can tell. */
	valueColumnKeys: string[];
	onChange: (next: DashboardtypesSecondaryAxisDTO[]) => void;
}

/**
 * The panel's Y axes as cards, primary first, shown once there is a secondary axis;
 * until then only the add button. A card, or adding an axis, opens the axis pane.
 */
function AxisCardList({
	primary,
	primaryUnit,
	axes,
	valueColumnKeys,
	changed,
	onReset,
	onEditAxis,
	onChange,
}: AxisCardListProps): JSX.Element {
	const hasSecondary = axes.length > 0;
	const hasTooManyAxes = axes.length + 1 > MAX_READABLE_AXES;
	const primarySeries = listPrimarySeries(valueColumnKeys, axes);

	const addBlockedHint =
		valueColumnKeys.length === 0
			? NO_SERIES_KEYS_HINT
			: primarySeries.length <= 1
				? ADD_AXIS_BLOCKED_HINT
				: undefined;
	const axesHint = hasTooManyAxes
		? TOO_MANY_AXES_HINT
		: hasUnlabelledSameUnit([
					{ unit: primaryUnit, label: primary?.label },
					...axes,
			  ])
			? SAME_UNIT_LABEL_HINT
			: undefined;

	const addAxis = useCallback((): void => {
		const id = newAxisId();
		onChange([
			...axes,
			{
				id,
				side: DashboardtypesSecondaryAxisSideDTO.right,
				series: [],
				stack: DashboardtypesStackModeDTO.none,
			},
		]);
		onEditAxis?.(id);
	}, [axes, onChange, onEditAxis]);
	const editAxis = useCallback(
		(axisId: string): void => onEditAxis?.(axisId),
		[onEditAxis],
	);
	const removeAxis = useCallback(
		(axisId: string): void => onChange(axes.filter(({ id }) => id !== axisId)),
		[axes, onChange],
	);

	return (
		<ConfigField
			label={hasSecondary ? 'Y axes' : 'Secondary axes'}
			help={
				(addBlockedHint || axesHint) && (
					<>
						{addBlockedHint && <div>{addBlockedHint}</div>}
						{axesHint && <div>{axesHint}</div>}
					</>
				)
			}
			changed={changed}
			onReset={onReset}
		>
			<div className={styles.axisList}>
				{hasSecondary && (
					<AxisCard
						axisId={PRIMARY_AXIS_ID}
						index={0}
						testIdPrefix="primary-axis"
						itemName="primary axis"
						name={primaryAxisName(primary)}
						unit={primaryUnit}
						isLeft={primary?.side !== DashboardtypesAxisSideDTO.right}
						seriesText={
							valueColumnKeys.length > 0
								? describeSeries(primarySeries)
								: 'all other series'
						}
						onEdit={editAxis}
					/>
				)}
				{axes.map((axis, index) => (
					<AxisCard
						key={axis.id}
						axisId={axis.id}
						index={index}
						testIdPrefix="secondary-axis"
						itemName="secondary axis"
						name={secondaryAxisName(axis, index)}
						unit={axis.unit}
						isLeft={axis.side === DashboardtypesSecondaryAxisSideDTO.left}
						seriesText={describeSeries(axis.series)}
						onEdit={editAxis}
						onRemove={removeAxis}
					/>
				))}
				<Button
					size="md"
					type="button"
					variant="dashed"
					color="secondary"
					prefix={<Plus size={14} />}
					testId="panel-editor-v2-add-axis"
					disabled={Boolean(addBlockedHint)}
					disabledTooltip={undefined}
					onClick={addAxis}
				>
					Add axis
				</Button>
			</div>
		</ConfigField>
	);
}

export default AxisCardList;
