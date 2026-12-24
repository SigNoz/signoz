import { useCallback } from 'react';
import { ArrowLeftToLine, ArrowRightToLine } from '@signozhq/icons';

import SummaryRow from '../../controls/SummaryRow/SummaryRow';
import { axisTitle } from './secondaryAxes';

interface AxisCardProps {
	axisId: string;
	index: number;
	testIdPrefix: string;
	itemName: string;
	name: string;
	unit?: string;
	isLeft: boolean;
	/** What the axis draws: its series keys, or a phrase standing in for them. */
	seriesText: string;
	onEdit: (axisId: string) => void;
	/** Unset for the primary axis, which can't be removed. */
	onRemove?: (axisId: string) => void;
}

/** One Y axis as a summary card; it is edited in the axis pane. */
function AxisCard({
	axisId,
	index,
	testIdPrefix,
	itemName,
	name,
	unit,
	isLeft,
	seriesText,
	onEdit,
	onRemove,
}: AxisCardProps): JSX.Element {
	const SideIcon = isLeft ? ArrowLeftToLine : ArrowRightToLine;
	const handleEdit = useCallback((): void => onEdit(axisId), [onEdit, axisId]);
	const handleRemove = useCallback(
		(): void => onRemove?.(axisId),
		[onRemove, axisId],
	);

	return (
		<SummaryRow
			index={index}
			testIdPrefix={testIdPrefix}
			itemName={itemName}
			marker={<SideIcon size={14} aria-hidden />}
			title={axisTitle(name, unit)}
			subtitle={`${isLeft ? 'Left' : 'Right'} · ${seriesText}`}
			onEdit={handleEdit}
			onRemove={onRemove && handleRemove}
		/>
	);
}

export default AxisCard;
