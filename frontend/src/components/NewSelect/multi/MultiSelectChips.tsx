import type { ReactNode } from 'react';
import { Tooltip } from '@signozhq/ui/tooltip';

import OverflowChip from '../SelectChip/OverflowChip';
import SelectChip from '../SelectChip/SelectChip';
import type { CustomMultiSelectProps, OptionData } from '../types';
import { findOptionLabelText } from '../utils';

interface MultiSelectChipsProps extends Pick<
	CustomMultiSelectProps,
	'maxTagTextLength' | 'maxTagPlaceholder' | 'showLabels'
> {
	values: string[];
	visibleCount: number;
	options: OptionData[];
	activeChip: number;
	selectedChips: number[];
	onRemove: (value: string) => void;
	onRemovePress: () => void;
}

const defaultPlaceholder = (omitted: unknown[]): ReactNode =>
	`+ ${omitted.length} ...`;

function MultiSelectChips({
	values,
	visibleCount,
	options,
	maxTagTextLength,
	maxTagPlaceholder = defaultPlaceholder,
	showLabels,
	activeChip,
	selectedChips,
	onRemove,
	onRemovePress,
}: MultiSelectChipsProps): JSX.Element {
	const omitted = values.slice(visibleCount);

	const getChipText = (value: string): string => {
		if (showLabels) {
			return findOptionLabelText(options, value);
		}
		return maxTagTextLength !== undefined && value.length > maxTagTextLength
			? `${value.slice(0, maxTagTextLength)}...`
			: value;
	};

	return (
		<>
			{values.slice(0, visibleCount).map((value, index) => (
				<Tooltip key={value} side="top" title={findOptionLabelText(options, value)}>
					<SelectChip
						label={getChipText(value)}
						isActive={index === activeChip}
						isSelected={selectedChips.includes(index)}
						onRemove={(): void => onRemove(value)}
						onRemovePress={onRemovePress}
						data-testid={`selected-tag-${value}`}
					/>
				</Tooltip>
			))}
			{omitted.length > 0 && (
				<OverflowChip>
					{maxTagPlaceholder(omitted.map((value) => ({ label: value, value })))}
				</OverflowChip>
			)}
		</>
	);
}

export default MultiSelectChips;
