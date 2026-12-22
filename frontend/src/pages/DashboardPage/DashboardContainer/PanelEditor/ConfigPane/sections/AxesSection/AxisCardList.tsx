import { Plus } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import {
	type DashboardtypesAxesDTO,
	DashboardtypesAxisSideDTO,
	type DashboardtypesSecondaryAxisDTO,
	DashboardtypesSecondaryAxisSideDTO,
	DashboardtypesStackModeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { PRIMARY_AXIS_ID } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/constants';

import ConfigField from '../../controls/ConfigField/ConfigField';
import type { SectionEditorContext } from '../../sectionContext';
import type { FieldResetProps } from '../../utils/changes';
import AxisCard from './AxisCard';
import {
	MAX_READABLE_AXES,
	SAME_UNIT_LABEL_HINT,
	TOO_MANY_AXES_HINT,
} from './options';
import {
	hasUnlabelledSameUnit,
	newAxisId,
	primaryAxisName,
	secondaryAxisName,
} from './secondaryAxes';

import styles from './AxesSection.module.scss';

interface AxisCardListProps
	extends FieldResetProps, Pick<SectionEditorContext, 'onEditAxis'> {
	/** The `axes` slice, whose own fields are the primary axis. */
	primary: DashboardtypesAxesDTO | undefined;
	primaryUnit?: string;
	axes: DashboardtypesSecondaryAxisDTO[];
	/** Value column keys the panel's queries produce; empty when only a run can tell. */
	valueColumnKeys: string[];
	/** Whether the kind stacks secondary axes, so a new one starts with an explicit mode. */
	seedsStack?: boolean;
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
	seedsStack,
	changed,
	onReset,
	onEditAxis,
	onChange,
}: AxisCardListProps): JSX.Element {
	const hasSecondary = axes.length > 0;
	const tooMany = axes.length + 1 > MAX_READABLE_AXES;
	const help = tooMany
		? TOO_MANY_AXES_HINT
		: hasUnlabelledSameUnit([
					{ unit: primaryUnit, label: primary?.label },
					...axes,
			  ])
			? SAME_UNIT_LABEL_HINT
			: undefined;

	const bound = new Set(axes.flatMap((axis) => axis.series ?? []));
	const primarySeries = valueColumnKeys.filter((key) => !bound.has(key));
	const describeSeries = (series: string[]): string =>
		series.length > 0 ? series.join(', ') : 'no series';

	const addAxis = (): void => {
		const id = newAxisId();
		onChange([
			...axes,
			{
				id,
				side: DashboardtypesSecondaryAxisSideDTO.right,
				series: [],
				...(seedsStack && { stack: DashboardtypesStackModeDTO.none }),
			},
		]);
		onEditAxis?.(id);
	};

	return (
		<ConfigField
			label={hasSecondary ? 'Y axes' : 'Secondary axes'}
			help={help}
			changed={changed}
			onReset={onReset}
		>
			<div className={styles.axisList}>
				{hasSecondary && (
					<AxisCard
						index={0}
						testIdPrefix="primary-axis"
						noun="primary axis"
						name={primaryAxisName(primary)}
						unit={primaryUnit}
						isLeft={primary?.side !== DashboardtypesAxisSideDTO.right}
						seriesText={
							valueColumnKeys.length > 0
								? describeSeries(primarySeries)
								: 'all other series'
						}
						onEdit={(): void => onEditAxis?.(PRIMARY_AXIS_ID)}
					/>
				)}
				{axes.map((axis, index) => (
					<AxisCard
						key={axis.id}
						index={index}
						testIdPrefix="secondary-axis"
						noun="secondary axis"
						name={secondaryAxisName(axis, index)}
						unit={axis.unit}
						isLeft={axis.side === DashboardtypesSecondaryAxisSideDTO.left}
						seriesText={describeSeries(axis.series ?? [])}
						onEdit={(): void => onEditAxis?.(axis.id)}
						onRemove={(): void => onChange(axes.filter(({ id }) => id !== axis.id))}
					/>
				))}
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
		</ConfigField>
	);
}

export default AxisCardList;
