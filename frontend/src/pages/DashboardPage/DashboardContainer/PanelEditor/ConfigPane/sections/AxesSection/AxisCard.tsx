import { ArrowLeftToLine, ArrowRightToLine } from '@signozhq/icons';

import ThresholdRowShell from '../ThresholdsSection/rows/shared/ThresholdRowShell';

interface AxisCardProps {
	index: number;
	testIdPrefix: string;
	noun: string;
	name: string;
	unit?: string;
	isLeft: boolean;
	/** What the axis draws: its series keys, or a phrase standing in for them. */
	seriesText: string;
	onEdit: () => void;
	/** Unset for the primary axis, which can't be removed. */
	onRemove?: () => void;
}

/** One Y axis as a summary card; it is edited in the axis pane. */
function AxisCard({
	index,
	testIdPrefix,
	noun,
	name,
	unit,
	isLeft,
	seriesText,
	onEdit,
	onRemove,
}: AxisCardProps): JSX.Element {
	const SideIcon = isLeft ? ArrowLeftToLine : ArrowRightToLine;
	return (
		<ThresholdRowShell
			index={index}
			testIdPrefix={testIdPrefix}
			noun={noun}
			marker={<SideIcon size={14} aria-hidden />}
			isEditing={false}
			title={unit ? `${name} · ${unit}` : name}
			subtitle={`${isLeft ? 'Left' : 'Right'} · ${seriesText}`}
			onEdit={onEdit}
			onRemove={onRemove}
		/>
	);
}

export default AxisCard;
